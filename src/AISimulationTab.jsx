import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import toast from 'react-hot-toast';
import FileBrowser from './components/FileBrowser';
import StepProgress from './components/StepProgress';
import StepReview from './components/StepReview';
import { isStepModeTask, stepStrings, failedStageText, stepErrorText } from './components/stepMode';
import { classStrings } from './components/classApi';
import promptExamples from './data/promptExamples';
import { formatFileSize } from './utils/fileUtils';

// --- Language dictionary ---
const strings = {
  zh: {
    newSimulationTitle: '创建新的仿真任务',
    promptPlaceholder: '描述越具体，成功率越高（400 字以上最佳）。建议写清：\n• 几何与尺寸（如 1m×1m 方腔，二维）\n• 网格（如 20×20×1）\n• 边界条件（入口/出口/壁面，速度或压力值）\n• 物性与求解器（如不可压层流 icoFoam，nu=1e-5）\n• 时间设置（起止时间、时间步、输出间隔）\n\n不确定怎么写？点下方「示例 Prompt」直接填入再改。',
    submitButton: '提交任务',
    submittingButton: '提交中...',
    historyTitle: '历史记录',
    loadingHistory: '加载历史记录中...',
    noHistory: '你还没有任何仿真记录。',
    noMatchingHistory: '当前筛选条件下没有任务。',
    case: '任务',
    demand: '需求',
    status: '状态',
    time: '时间',
    downloadButton: '下载结果 (.zip)',
    downloadError: '下载失败',
    deleteButton: '删除',
    undoButton: '撤销',
    taskDeletedToast: '任务已删除',
    taskRestoredToast: '任务已恢复',
    taskQueuedToast: '新任务已排队!',
    taskStatusUpdateToast: '状态更新为',
    showMore: '展开',
    showLess: '收起',
    filterAll: '全部',
    filterActive: '进行中',
    filterCompleted: '已完成',
    filterFailed: '失败',
    filterCancelled: '已取消',
    modelSettings: '模型选择',
    modelSettingsHint: '',
    modelProvider: 'LLM 提供商',
    modelVersion: '模型版本',
    apiKey: 'API Key',
    apiKeyHint: '仅用于本次任务，提交后立即从服务器删除',
    modelChoiceDefault: 'Codex (gpt-6-luna)',
    modelChoiceDefaultDesc: '平台提供 · 每人每天 {limit} 次',
    dailyUsage: '今日已用 {used}/{limit} 次',
    dailyUsageExhausted: '今日额度已用完，请明天再试或使用 BYOK',
    modelChoiceClaude: 'Claude (Opus 5.5)',
    modelChoiceClaudeDesc: '平台提供 · 每人每天 Opus 2 次 / Sonnet 5 次 · 高峰时可能排队',
    modelChoiceBYOK: '自带 API Key (BYOK)',
    modelChoiceBYOKDesc: '使用自己的 API Key，不受平台额度限制',
    promptRequired: '请输入仿真需求！',
    apiKeyRequired: '请输入你的 API Key。',
    apiKeyInvalidOpenAI: 'OpenAI API Key 应以 "sk-" 开头，请检查格式。',
    apiKeyInvalidAnthropic: 'Anthropic API Key 应以 "sk-ant-" 开头，请检查格式。',
    codexTokenLabel: 'Codex 认证 Token（可选）',
    codexTokenPlaceholder: '粘贴 ~/.codex/auth.json 中的 access_token',
    codexTokenHint: '留空则使用平台默认额度。填写自己的 token 则不受平台额度限制。⚠️ Codex token 每 ~10 天就会过期，需要重新登录 ChatGPT 客户端获取，建议长期使用选 BYOK 的常规 API Key。',
    codexTokenRequired: 'BYOK 模式下必须填写你自己的 Codex Token。',
    byokProviderLabel: '提供商',
    builtInSolver: '内置求解器',
    solverOpenFOAM: 'OpenFOAM v10',
    solverAMReX: 'AMReX',
    solverAMReXNote: 'AMReX-Agent 正在开发中，敬请期待。',
    cancelButton: '取消',
    cancellingButton: '取消中...',
    taskCancelledToast: '任务已取消',
    cancelFailedToast: '取消失败',
    examplesTitle: '示例 Prompt（点击填入）',
    examplesHint: '建议从简单算例开始。更多验证过的 Prompt 见',
    examplesLinkText: 'FoamGPT 数据集',
    meshUploadLabel: '上传网格文件（可选）',
    meshUploadHint: '支持 Gmsh .msh 格式，最大 100 MB',
    meshUploadInvalidType: '仅支持 .msh 文件',
    meshUploadTooLarge: '文件不能超过 100 MB',
    meshUploadUploading: '上传网格文件中...',
    meshUploadRemove: '移除',
    meshUploadFailed: '网格文件上传失败',
    caseUploadLabel: '上传已有 OpenFOAM 算例（可选）',
    caseUploadHint: '把整个算例目录打成 .zip，最大 100 MB',
    caseUploadExplain: '已附带算例时，需求可以留空：Foam-Agent 会按原样运行，只在跑不通时做必要修复。也可以写明想改什么（比如换边界条件、延长计算时间）。请先删掉结果时间目录和 processor* 文件夹以减小体积。',
    caseUploadInvalidType: '请上传 .zip 压缩包',
    caseUploadTooLarge: '压缩包不能超过 100 MB',
    caseUploadUploading: '上传算例中...',
    caseUploadFailed: '算例上传失败',
    caseUploadAutoOnly: '导入已有算例目前只支持自动模式',
    errorCaseImportFailed: '上传的算例没能导入。请确认 ZIP 里是一个完整的 OpenFOAM 算例（system/controlDict、constant/ 和 0/ 初始条件）；执行报告里写明了具体被拒的原因。',
    errorCaseTargetMismatch: '上传的算例是为另一个 OpenFOAM 版本写的。本平台运行 OpenFOAM Foundation v10，ESI/OpenCFD（v2xxx）或其他 Foundation 版本的算例通常需要先改字典。',
    errorCaseArchiveRejected: '上传的算例压缩包无法使用：不是有效的 .zip、内容为空，或解压后超过平台的磁盘上限。请检查后重新打包上传。本次没有调用模型。',
    errorCaseArchiveDownload: '平台没能从存储中取回您上传的算例压缩包。这是平台侧的问题——请重新提交，本次不计入每日额度。',
    errorMeshDownload: '平台没能从存储中取回您上传的网格文件。这是平台侧的问题——请重新提交，本次不计入每日额度。',
    errorPreRunNoProgress: '预运行连续几轮修复后报错完全没有变化，继续修复也不会有进展，已停止。可以查看文件和日志里的报错，补充需求后重新提交。',
    errorPreRunExhausted: '预运行修复次数已用完，问题仍未解决。可以查看文件和日志里的报错，补充需求后重新提交。',
    autoStages: {
      auto_import: '导入算例中',
      auto_meshing: '生成网格中',
      auto_setup: '编写算例文件中',
      auto_running: '仿真运行中',
      auto_repairing: '修复问题中（第 {n} 轮）',
      auto_visualizing: '生成可视化中',
    },
    heavyPromptHint: '这类问题（耦合、相变、自定义求解器等）通常要跑很久——Foam-Agent 有时会自己编写并编译求解器。建议把超时设为 120 分钟。',
    heavyPromptSet120: '设为 120 分钟',
    preRunSettings: '执行设置',
    preRunHint: '（可选）选择执行模式和 Pre-Run 验证',
    preRunSteps: 'Pre-Run 步数',
    preRunSingleStep: '单步验证（默认）',
    preRun10Steps: '10 步',
    preRun100Steps: '100 步',
    pipelineMode: '执行模式',
    pipelineModeAuto: '端到端模式（End-to-End）',
    pipelineModeControlled: '交互模式（Interactive）',
    pipelineCheckpoints: '暂停检查点',
    pipelineCheckpointFiles: '检查生成文件',
    pipelineCheckpointPreRun: '检查 Pre-Run 结果',
    pipelineStageLabel: '当前阶段',
    pipelineStages: {
      planning: '分析需求中',
      plan_review: '方案待审阅',
      generating: '生成文件中',
      files_review: '文件待检查',
      pre_running: '预运行中',
      pre_run_review: 'Pre-Run 待检查',
      running: '仿真运行中',
      reviewing: '错误修复中',
    },
    checkpointStatus: '待确认',
    checkpointOriginalEndTime: '完整 endTime',
    checkpointPreRunEndTime: 'Pre-Run 步数',
    checkpointConfirmButton: '继续运行',
    checkpointRejectButton: '放弃',
    checkpointConfirmingButton: '确认中...',
    checkpointConfirmedToast: '已确认，完整仿真即将开始',
    checkpointRejectedToast: '已放弃，任务标记为失败',
    checkpointActionFailedToast: '操作失败',
    browsePreRunButton: '查看 Pre-Run 结果',
    browseFilesReviewButton: '查看生成文件',
    browseFilesButton: '浏览文件',
    errorReason: '失败原因',
    warningLabel: '注意',
    warnVisualizationTimeout: '求解器已成功算完，结果完整可用；只是在生成图表时到了时间上限，可视化输出可能缺失或不完整。',
    warnVisualizationFailed: '仿真已成功算完，结果完整可用；只是 Foam-Agent 没能生成图表。',
    errorRepairNoProgress: 'Foam-Agent 停止了自动修复：最后一次修复没有改动任何内容，说明它遇到了自己改不了的错误。可以先看执行报告和下方提示找到卡住的位置；把几何、边界条件、求解器写得更具体或更简单，通常就能过去。',
    errorReviewExhausted: '算例在达到自动“审查-修复”轮次上限后仍未跑通。执行报告里有最后一次的错误；把求解器、边界条件、时间步写得更明确通常有帮助。',
    errorStaticReview: '生成的算例没有通过 Foam-Agent 的运行前审查，因此没有执行。审查指出的问题见执行报告。',
    errorPreparation: 'Foam-Agent 没能完成准备阶段。这通常是平台侧的问题，与您的需求无关——请重试，本次不计入每日额度。',
    errorPlatformResources: 'Foam-Agent 需要的平台资源暂时不可用，这是我们这边的问题——请稍后重试，本次不计入每日额度。',
    viewReport: '执行报告',
    reportTitle: 'Foam-Agent 执行报告',
    reportLoadFailed: '执行报告加载失败',
    errorCodexQuota: '平台 Codex 额度暂时用完，每几小时会自动恢复，请稍等后重试，或使用 BYOK 自带 API Key。',
    errorCodexQuotaUntil: '平台共享模型额度已用完，将于 {time} 恢复；本次不计入每日额度。在此之前请使用 BYOK 自带 API Key。',
    errorRateLimit: 'LLM API 速率限制或额度超限，请稍后重试或更换 API Key / 模型。',
    errorAuth: 'LLM API 认证失败，请检查你的 API Key。',
    errorAuthPlatform: '平台默认模型暂时不可用（认证失败），管理员已收到通知。你可以先用 BYOK 自带 API Key 继续。',
    errorAuthByok: '你的 API Key 无效或已过期，请到服务商后台核对后重新提交。',
    errorBridgeAuth: '平台的订阅版 Claude 桥接未认证（登录已过期），管理员已收到通知。请改用默认模型，或使用 BYOK 自带 API Key。',
    errorBridgeQuota: '平台的 Claude（Opus/Sonnet）用量已到上限，几小时内会恢复；本次不计入每日额度。可以先改用默认模型，或使用 BYOK 自带 API Key。',
    errorLlmUpstream: 'LLM 网关返回了临时错误（5xx），Foam-Agent 不会自动重试，所以任务提前结束。这不是你 prompt 的问题，直接重新提交即可。',
    errorLlmResponse: 'LLM 返回了空的或被截断的响应，Foam-Agent 未重试即停止。这是平台侧的瞬时问题，不是你 prompt 的问题，直接重新提交即可。',
    errorTimeout: '仿真未在限定时间内收敛。建议放宽残差标准、简化模型，或延长超时时间。',
    errorOOM: '网格过大导致内存不足（OOM）。建议简化几何、降低网格密度，或上传更精简的 .msh 文件。',
    errorDiskExceeded: '仿真输出超过磁盘限制。建议减少输出频率（增大 writeInterval）或简化模型。',
    errorConfigError: '仿真配置错误，请查看详细日志。',
    timeoutLabel: '超时时间',
    timeoutDefault: '默认（60 分钟）',
    resourceHint: '提示:多相流、流固耦合、精细网格等复杂算例可能超出时限或内存(单核运行)。建议先用较粗网格/较短物理时长验证设置,再逐步加密;必要时选择更长的超时时间。已经跑失败的算例,可到 cfdqanda.com(同账号登录)提交专业诊断。',
    queuePosition: '排队第 {n} 位',
    queueElapsed: '已等待 {min} 分钟',
    queueElapsedShort: '刚提交',
    cloudStorageDetail: '{count} 个任务',
    expiresInDays: '{days} 天后自动删除',
    expiresToday: '今天将自动删除',
    saveSettings: '保存设置',
    saveModelSettings: '保存模型设置',
    saveExecutionSettings: '保存执行设置',
    settingsSaved: '设置已保存',
    modelSettingsSaved: '模型设置已保存',
    executionSettingsSaved: '执行设置已保存',
    settingsLoaded: '已加载上次保存的设置',
  },
  en: {
    newSimulationTitle: 'Create a new simulation task',
    promptPlaceholder: 'The more specific, the higher the success rate (400+ chars works best). Try to include:\n• Geometry & dimensions (e.g. 1m x 1m cavity, 2D)\n• Mesh (e.g. 20 x 20 x 1)\n• Boundary conditions (inlet/outlet/walls, velocity or pressure values)\n• Properties & solver (e.g. incompressible laminar icoFoam, nu=1e-5)\n• Time settings (start/end time, time step, write interval)\n\nNot sure how to phrase it? Click an Example Prompt below and edit it.',
    submitButton: 'Submit Task',
    submittingButton: 'Submitting...',
    historyTitle: 'History',
    loadingHistory: 'Loading history...',
    noHistory: 'You do not have any simulation records yet.',
    noMatchingHistory: 'No tasks match the current filter.',
    case: 'Case',
    demand: 'Demand',
    status: 'Status',
    time: 'Time',
    downloadButton: 'Download Results (.zip)',
    downloadError: 'Download failed',
    deleteButton: 'Delete',
    undoButton: 'Undo',
    taskDeletedToast: 'Task deleted',
    taskRestoredToast: 'Task restored',
    taskQueuedToast: 'New task has been queued!',
    taskStatusUpdateToast: 'status updated to',
    showMore: 'more',
    showLess: 'less',
    filterAll: 'All',
    filterActive: 'Active',
    filterCompleted: 'Completed',
    filterFailed: 'Failed',
    filterCancelled: 'Cancelled',
    modelSettings: 'Model Selection',
    modelSettingsHint: '',
    modelProvider: 'LLM Provider',
    modelVersion: 'Model Version',
    apiKey: 'API Key',
    apiKeyHint: 'Used only for this task. Deleted from server immediately after pickup.',
    modelChoiceDefault: 'Codex (gpt-6-luna)',
    modelChoiceDefaultDesc: 'Platform-provided · {limit} tasks/day per user',
    dailyUsage: 'Used {used}/{limit} today',
    dailyUsageExhausted: 'Daily quota exhausted. Try again tomorrow or use BYOK.',
    modelChoiceClaude: 'Claude (Opus 5.5)',
    modelChoiceClaudeDesc: 'Platform-provided · daily per user: Opus ×2, Sonnet ×5 · may queue at peak',
    modelChoiceBYOK: 'Bring Your Own Key (BYOK)',
    modelChoiceBYOKDesc: 'Use your own API key, no platform quota limits',
    promptRequired: 'Please enter your simulation requirements!',
    apiKeyRequired: 'Please enter your API Key.',
    apiKeyInvalidOpenAI: 'OpenAI API Key should start with "sk-". Please check the format.',
    apiKeyInvalidAnthropic: 'Anthropic API Key should start with "sk-ant-". Please check the format.',
    codexTokenLabel: 'Codex Auth Token (optional)',
    codexTokenPlaceholder: 'Paste access_token from ~/.codex/auth.json',
    codexTokenHint: 'Leave empty to use platform shared quota. Provide your own token for unlimited usage. ⚠️ Codex tokens expire every ~10 days and require re-login through the ChatGPT client; for stable long-term use prefer BYOK with a regular API key.',
    codexTokenRequired: 'BYOK mode requires your own Codex Token.',
    byokProviderLabel: 'Provider',
    builtInSolver: 'Built-in Solver',
    solverOpenFOAM: 'OpenFOAM v10',
    solverAMReX: 'AMReX',
    solverAMReXNote: 'AMReX-Agent is under development. Coming soon.',
    cancelButton: 'Cancel',
    cancellingButton: 'Cancelling...',
    taskCancelledToast: 'Task cancelled',
    cancelFailedToast: 'Cancel failed',
    examplesTitle: 'Example Prompts (click to fill)',
    examplesHint: 'Start with simple cases. More tested prompts at',
    examplesLinkText: 'FoamGPT Dataset',
    meshUploadLabel: 'Upload Mesh File (optional)',
    meshUploadHint: 'Gmsh .msh format, max 100 MB',
    meshUploadInvalidType: 'Only .msh files are supported',
    meshUploadTooLarge: 'File must be less than 100 MB',
    meshUploadUploading: 'Uploading mesh file...',
    meshUploadRemove: 'Remove',
    meshUploadFailed: 'Mesh file upload failed',
    caseUploadLabel: 'Upload an existing OpenFOAM case (optional)',
    caseUploadHint: 'zip the whole case directory, max 100 MB',
    caseUploadExplain: 'With a case attached the request may be left empty: Foam-Agent runs it as supplied and repairs only what stops it running. Or say what to change (boundary conditions, end time, ...). Remove result time directories and processor* folders first to keep it small.',
    caseUploadInvalidType: 'Please upload a .zip archive',
    caseUploadTooLarge: 'The archive must be less than 100 MB',
    caseUploadUploading: 'Uploading case...',
    caseUploadFailed: 'Case upload failed',
    caseUploadAutoOnly: 'Importing an existing case is available in auto mode only',
    errorCaseImportFailed: 'The uploaded case could not be imported. Make sure the ZIP holds one complete OpenFOAM case (system/controlDict, constant/ and the 0/ initial conditions); the workflow report shows exactly what was rejected.',
    errorCaseTargetMismatch: 'The uploaded case is written for a different OpenFOAM version. This platform runs OpenFOAM Foundation v10; cases from ESI/OpenCFD (v2xxx) or other Foundation releases usually need dictionary changes first.',
    errorCaseArchiveRejected: "The uploaded case archive can't be used: it is not a valid .zip, it is empty, or it unpacks to more than the platform's disk limit. Please check it and upload it again. No model was called for this run.",
    errorCaseArchiveDownload: "The platform could not fetch your uploaded case archive from storage. This is a platform-side problem — please submit again; this run does not count toward your daily quota.",
    errorMeshDownload: "The platform could not fetch your uploaded mesh file from storage. This is a platform-side problem — please submit again; this run does not count toward your daily quota.",
    errorPreRunNoProgress: "The pre-run errors stayed exactly the same over several repair rounds, so further repairs would not help; the run was stopped. Check the errors in the files and logs, add detail to your request, and submit again.",
    errorPreRunExhausted: "The pre-run used up its repair attempts without fixing the problem. Check the errors in the files and logs, add detail to your request, and submit again.",
    autoStages: {
      auto_import: 'Importing case',
      auto_meshing: 'Generating mesh',
      auto_setup: 'Writing case files',
      auto_running: 'Running simulation',
      auto_repairing: 'Fixing problems (round {n})',
      auto_visualizing: 'Generating visualizations',
    },
    heavyPromptHint: 'Problems like this (coupled physics, phase change, custom solvers) often run long — Foam-Agent sometimes writes and compiles its own solver. A 120-minute timeout is recommended.',
    heavyPromptSet120: 'Use 120 min',
    preRunSettings: 'Execution Settings',
    preRunHint: '(Optional) Choose execution mode and Pre-Run validation',
    preRunSteps: 'Pre-Run Steps',
    preRunSingleStep: 'Single step (default)',
    preRun10Steps: '10 steps',
    preRun100Steps: '100 steps',
    pipelineMode: 'Execution Mode',
    pipelineModeAuto: 'End-to-End',
    pipelineModeControlled: 'Interactive (step-by-step)',
    pipelineCheckpoints: 'Review Checkpoints',
    pipelineCheckpointFiles: 'Review generated files',
    pipelineCheckpointPreRun: 'Review Pre-Run results',
    pipelineStageLabel: 'Current Stage',
    pipelineStages: {
      planning: 'Analyzing requirements',
      plan_review: 'Plan awaiting review',
      generating: 'Generating files',
      files_review: 'Files awaiting review',
      pre_running: 'Pre-running',
      pre_run_review: 'Pre-Run awaiting review',
      running: 'Running simulation',
      reviewing: 'Fixing errors',
    },
    checkpointStatus: 'Awaiting Review',
    checkpointOriginalEndTime: 'Full endTime',
    checkpointPreRunEndTime: 'Pre-Run Steps',
    checkpointConfirmButton: 'Continue Run',
    checkpointRejectButton: 'Reject',
    checkpointConfirmingButton: 'Confirming...',
    checkpointConfirmedToast: 'Confirmed. Full simulation will start shortly.',
    checkpointRejectedToast: 'Rejected. Task marked as failed.',
    checkpointActionFailedToast: 'Action failed',
    browsePreRunButton: 'View Pre-Run Results',
    browseFilesReviewButton: 'View Generated Files',
    browseFilesButton: 'Browse Files',
    errorReason: 'Reason',
    warningLabel: 'Note',
    warnVisualizationTimeout: 'The solver finished successfully and the results are complete — the time limit was only hit while generating plots, so visualization output may be missing or incomplete.',
    warnVisualizationFailed: 'The simulation finished successfully and the results are complete — Foam-Agent just could not generate the plots.',
    errorRepairNoProgress: 'Foam-Agent stopped repairing the case because its last fix changed nothing — it hit an error it cannot correct on its own. The workflow report and the hints below show where it got stuck; a simpler or more fully specified request (geometry, boundary conditions, solver) usually gets past it.',
    errorReviewExhausted: 'The case still failed after the maximum number of automatic review-and-fix rounds. The workflow report shows the last error; being explicit about the solver, boundary conditions and time step usually helps.',
    errorStaticReview: 'The generated case did not pass Foam-Agent\'s pre-run review, so it was not executed. See the workflow report for what the review flagged.',
    errorPreparation: 'Foam-Agent could not finish preparing the case. This is usually a platform-side problem, not your request — please try again; this run does not count toward your daily quota.',
    errorPlatformResources: 'A platform resource Foam-Agent needs was unavailable. That is on our side — please try again shortly; this run does not count toward your daily quota.',
    viewReport: 'Workflow report',
    reportTitle: 'Foam-Agent workflow report',
    reportLoadFailed: 'Could not load the workflow report',
    errorCodexQuota: 'Platform Codex quota temporarily exhausted. It resets every few hours — please wait and try again, or use BYOK with your own API key.',
    errorCodexQuotaUntil: 'The platform\'s shared model quota is used up until {time}; this run did not count toward your daily quota. Until then, please use BYOK with your own API key.',
    errorRateLimit: 'LLM API rate limit or quota exceeded. Please try again later, or use a different API key / model.',
    errorAuth: 'LLM API authentication failed. Please check your API key.',
    errorAuthPlatform: 'Platform default model is temporarily unavailable (authentication failed). The administrator has been notified — meanwhile you can use BYOK with your own API key.',
    errorAuthByok: 'Your API key is invalid or expired. Please verify it in your provider dashboard and resubmit.',
    errorBridgeAuth: "The platform's subscription-Claude bridge is not authenticated (its login session expired). The administrator has been notified. Please re-run with the default model, or use BYOK with your own API key.",
    errorBridgeQuota: "The platform's Claude (Opus/Sonnet) usage limit is reached; it resets within a few hours and this run did not count toward your daily quota. Please try the default model, or use BYOK with your own API key.",
    errorLlmUpstream: 'The LLM gateway returned a temporary error (5xx) and Foam-Agent does not retry these, so the run stopped early. This is not a problem with your prompt — please just resubmit.',
    errorLlmResponse: 'The LLM returned an empty or truncated response and Foam-Agent stopped instead of retrying. This is a transient platform-side issue, not a problem with your prompt — please just resubmit.',
    errorTimeout: 'Simulation did not converge within the time limit. Try relaxing residual targets, simplifying the model, or increasing the timeout.',
    errorOOM: 'Out of memory (OOM) — mesh too large. Try simplifying geometry, reducing mesh density, or uploading a lighter .msh file.',
    errorDiskExceeded: 'Simulation output exceeded disk limit. Try reducing output frequency (increase writeInterval) or simplifying the model.',
    errorConfigError: 'Simulation configuration error. Check the log for details.',
    timeoutLabel: 'Timeout',
    timeoutDefault: 'Default (60 min)',
    resourceHint: 'Note: complex cases (multiphase, FSI, fine meshes) may exceed the time limit or memory (single-core execution). Start with a coarser mesh / shorter physical time to validate the setup, then refine; pick a longer timeout if needed. For cases that already failed, submit them for professional diagnosis at cfdqanda.com (same account).',
    queuePosition: '#{n} in queue',
    queueElapsed: 'waiting {min} min',
    queueElapsedShort: 'just submitted',
    cloudStorageDetail: '{count} tasks',
    expiresInDays: 'Auto-deletes in {days}d',
    expiresToday: 'Auto-deletes today',
    saveSettings: 'Save Settings',
    saveModelSettings: 'Save Model Settings',
    saveExecutionSettings: 'Save Execution Settings',
    settingsSaved: 'Settings saved',
    modelSettingsSaved: 'Model settings saved',
    executionSettingsSaved: 'Execution settings saved',
    settingsLoaded: 'Loaded saved settings',
  }
};

const PROMPT_TRUNCATE_LENGTH = 120;
const UNDO_TOAST_DURATION = 8000; // 8 seconds to click undo

// TTL constants (must match worker.py)
const TTL_FAILED_DAYS = 7;
const TTL_COMPLETED_DAYS = 14;

// Returns days remaining before auto-deletion, or null if no TTL applies
function getDaysUntilExpiry(sim) {
  const ttl = (sim.status === 'failed' || sim.status === 'cancelled')
    ? TTL_FAILED_DAYS
    : sim.status === 'completed'
      ? TTL_COMPLETED_DAYS
      : null;
  if (ttl === null) return null;
  const created = new Date(sim.created_at);
  const expiresAt = new Date(created.getTime() + ttl * 24 * 60 * 60 * 1000);
  const remaining = Math.ceil((expiresAt - Date.now()) / (24 * 60 * 60 * 1000));
  return remaining;
}

// Known model versions per provider (updated 2026-03)
// Users can also type any custom model ID not in this list
const MODEL_VERSIONS = {
  'openai': [
    { value: 'gpt-5.6-sol', label: 'gpt-5.6-sol (flagship, recommended)', isDefault: true },
    { value: 'gpt-5.5', label: 'gpt-5.5' },
    { value: 'gpt-5.4', label: 'gpt-5.4' },
    { value: 'gpt-5.4-mini', label: 'gpt-5.4-mini (fast)' },
    { value: 'gpt-5.3-codex', label: 'gpt-5.3-codex (legacy coding)' },
    { value: 'gpt-5-mini', label: 'gpt-5-mini (cheapest)' },
    { value: 'gpt-5-nano', label: 'gpt-5-nano' },
    { value: 'gpt-4.1', label: 'gpt-4.1' },
    { value: 'gpt-4.1-mini', label: 'gpt-4.1-mini' },
    { value: 'gpt-4o', label: 'gpt-4o' },
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini' },
    { value: 'o3', label: 'o3 (reasoning)' },
    { value: 'o3-pro', label: 'o3-pro (strongest reasoning)' },
    { value: 'o4-mini', label: 'o4-mini (fast reasoning)' },
  ],
  'anthropic': [
    { value: 'claude-sonnet-5-5', label: 'claude-sonnet-5-5 (recommended)', isDefault: true },
    { value: 'claude-opus-5-5', label: 'claude-opus-5-5 (most capable)' },
    { value: 'claude-haiku-5-5', label: 'claude-haiku-5-5 (fastest/cheapest)' },
    { value: 'claude-sonnet-4-6', label: 'claude-sonnet-4-6' },
    { value: 'claude-opus-4-6', label: 'claude-opus-4-6' },
  ],
  // DeepSeek V4 family (v4-pro / v4-flash) defaults to thinking mode, which
  // rejects tool_choice — incompatible with Foam-Agent's structured-output
  // planner. The legacy `deepseek-chat` / `deepseek-reasoner` aliases were
  // also removed from DeepSeek's API. Tested 2026-05-23, all DeepSeek models
  // currently fail at the planner stage with HTTP 400 "Thinking mode does
  // not support this tool_choice". Tracked in docs/active/Foam-Agent-Comments.md
  // (section 7) — fix needs upstream Foam-Agent extra_body passthrough.
  'deepseek': [
    { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro (currently unavailable)', isDefault: true },
    { value: 'deepseek-v4-flash', label: 'deepseek-v4-flash (currently unavailable)' },
  ],
  'qwen': [
    { value: 'qwen-plus', label: 'qwen-plus (recommended)', isDefault: true },
    { value: 'qwen-turbo', label: 'qwen-turbo (fast)' },
    { value: 'qwen-max', label: 'qwen-max (strongest)' },
    { value: 'qwen3.5-plus', label: 'qwen3.5-plus (latest)' },
  ],
};

// OpenAI-compatible providers: use OPENAI_API_BASE to redirect API calls
const OPENAI_COMPATIBLE_PROVIDERS = {
  'deepseek': 'https://api.deepseek.com',
  'qwen': 'https://dashscope.aliyuncs.com/compatible-mode/v1',
};

// studentClass: the class the user is a student of ({class_id, name}), or null (most users).
export default function AISimulationTab({ session, language, storageUsage, studentClass = null }) {
  const [loading, setLoading] = useState(true);
  const [simulations, setSimulations] = useState([]);
  const [newPrompt, setNewPrompt] = useState('');
  const [selectedSimulation, setSelectedSimulation] = useState(null);
  const [showFileBrowser, setShowFileBrowser] = useState(false);
  const [reportView, setReportView] = useState(null); // { id, html } of the open workflow report
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedPrompts, setExpandedPrompts] = useState(new Set());

  // Solver backend state
  const [solverBackend, setSolverBackend] = useState('openfoam-v10');

  // Model settings state
  // modelChoice: 'default' (openai-codex/gpt-6-luna), 'byok' (bring your own key)
  const [showModelSettings, setShowModelSettings] = useState(false);
  const [modelChoice, setModelChoice] = useState('default');
  const [modelProvider, setModelProvider] = useState('openai');
  const [modelVersion, setModelVersion] = useState('');
  const [codexModel, setCodexModel] = useState('');  // '' = default (gpt-6-luna)
  const [claudeModel, setClaudeModel] = useState('');  // '' = default (opus), via claude-bridge
  const [apiKey, setApiKey] = useState('');
  const [codexToken, setCodexToken] = useState('');
  const [meshFile, setMeshFile] = useState(null); // File object or null
  const [caseFile, setCaseFile] = useState(null); // existing OpenFOAM case (.zip) or null

  // Pre-run settings state
  const [showPreRunSettings, setShowPreRunSettings] = useState(false);
  const [preRunEndTime, setPreRunEndTime] = useState('1');  // '1' = single step (default), '10', '100'
  const [pipelineMode, setPipelineMode] = useState('auto');  // 'auto', 'controlled' (v1) or 'step' (controlled v2)
  const [selectedCheckpoints, setSelectedCheckpoints] = useState(['files_review', 'pre_run_review']);
  const [timeoutMinutes, setTimeoutMinutes] = useState('');  // '' = default (60 min)

  // Checkpoint action state (track which jobs are being confirmed/rejected)
  const [checkpointActionJobs, setCheckpointActionJobs] = useState(new Set());
  const [stepReviewId, setStepReviewId] = useState(null); // task id whose step review panel is open

  const [cancellingJobs, setCancellingJobs] = useState(new Set());

  // Daily usage state (used/limit/remaining)
  const [dailyUsage, setDailyUsage] = useState(null);

  // Queue info state (for showing position + elapsed time on queued tasks)
  const [queueInfo, setQueueInfo] = useState(null);
  const [now, setNow] = useState(Date.now());
  const toastedStatus = useRef(new Map());  // sim id -> last status we toasted
  // Seed from what is on screen, so a progress-only update to a task that was
  // already running when the page loaded doesn't toast "running" again.
  useEffect(() => {
    simulations.forEach((sim) => toastedStatus.current.set(sim.id, sim.status));
  }, [simulations]);

  const t = strings[language];
  const ts = stepStrings[language];
  const tc = classStrings[language];
  const API_URL = import.meta.env.VITE_API_SERVER_URL;

  // Class students: tasks go to the class unless submitted as personal.
  const [personalTask, setPersonalTask] = useState(false);
  // Ids of this user's tasks that were submitted in a class (badge on the card).
  // Queried only for class members, so the regular task query stays unchanged.
  const [classJobIds, setClassJobIds] = useState(() => new Set());
  useEffect(() => {
    if (!studentClass) return undefined;
    let alive = true;
    supabase.from('simulations').select('id').not('class_id', 'is', null)
      .then(({ data }) => { if (alive && data) setClassJobIds(new Set(data.map((r) => r.id))); });
    return () => { alive = false; };
  }, [studentClass]);

  // Controlled stages are plain keys; auto-mode progress from the worker is
  // auto_<stage>, with the repair round appended as auto_repairing:<n>.
  const stageLabel = (stage) => {
    if (stage.startsWith('auto_')) {
      const [key, round] = stage.split(':');
      return (t.autoStages[key] || key).replace('{n}', round || '1');
    }
    return t.pipelineStages[stage] || ts.stageLabels[stage] || stage;
  };

  // Coupled / phase-change / custom-solver requests regularly need more than
  // the 60-minute default (case review 2026-11-15: one compiled its own solver
  // and ran out of time at 40 min).
  const HEAVY_PROMPT_RE = /耦合|相变|熔化|融化|凝固|冷凝|沸腾|蒸发|自定义求解器|自写求解器|流固|共轭传热|coupled|conjugate|phase[- ]change|melting|solidification|condensation|boiling|evaporation|custom solver|fsi\b|fluid[- ]structure/i;
  const showHeavyPromptHint = HEAVY_PROMPT_RE.test(newPrompt)
    && (parseInt(timeoutMinutes, 10) || 60) < 120;

  // --- Persistent settings (localStorage) ---
  const SETTINGS_KEY = `cfdqanda_settings_${session?.user?.id || 'anon'}`;

  const saveModelSettings = () => {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    Object.assign(saved, { modelChoice, codexModel, claudeModel, modelProvider, modelVersion, solverBackend });
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(saved));
    toast.success(t.modelSettingsSaved);
  };

  const saveExecutionSettings = () => {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    Object.assign(saved, { pipelineMode, selectedCheckpoints, preRunEndTime, timeoutMinutes });
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(saved));
    toast.success(t.executionSettingsSaved);
  };

  // Load saved settings on mount (once)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (!saved) return;
      const s = JSON.parse(saved);
      if (s.modelChoice) setModelChoice(s.modelChoice);
      if (s.modelProvider) setModelProvider(s.modelProvider);
      // Coerce saved picks that are no longer offered (gpt-5.3-codex / gpt-5.2 are
      // rejected by ChatGPT/Codex accounts; gpt-5.4-mini was dropped) back to default.
      if (s.codexModel !== undefined) {
        const dropped = ['gpt-5.3-codex', 'gpt-5.2', 'gpt-5.4-mini'];
        setCodexModel(dropped.includes(s.codexModel) ? '' : s.codexModel);
      }
      if (s.claudeModel !== undefined) setClaudeModel(s.claudeModel === 'haiku' ? '' : s.claudeModel);
      if (s.modelVersion !== undefined) setModelVersion(s.modelVersion);
      if (s.solverBackend) setSolverBackend(s.solverBackend);
      if (s.pipelineMode) setPipelineMode(s.pipelineMode);
      if (s.selectedCheckpoints) setSelectedCheckpoints(s.selectedCheckpoints);
      if (s.preRunEndTime !== undefined) setPreRunEndTime(s.preRunEndTime);
      if (s.timeoutMinutes !== undefined) setTimeoutMinutes(s.timeoutMinutes);
    } catch { /* ignore corrupted localStorage */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch daily usage on mount and after each submission
  const fetchDailyUsage = async () => {
    try {
      const res = await fetch(`${API_URL}/api/v1/user/daily-usage`, {
        headers: { 'Authorization': `Bearer ${session.access_token}` },
      });
      if (res.ok) setDailyUsage(await res.json());
    } catch { /* ignore network errors */ }
  };
  useEffect(() => {
    fetchDailyUsage();
  }, [simulations.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // Step mode (v2) is gated server-side (admin/test accounts during rollout);
  // the daily-usage response says whether this account may use it.
  const stepModeAllowed = !!dailyUsage?.step_mode;
  useEffect(() => {
    if (dailyUsage && !dailyUsage.step_mode && pipelineMode === 'step') setPipelineMode('auto');
  }, [dailyUsage, pipelineMode]);

  // Queue status polling — only active when there are queued tasks
  useEffect(() => {
    const hasQueued = simulations.some((s) => s.status === 'queued');
    if (!hasQueued) { setQueueInfo(null); return; }

    const fetchQueue = async () => {
      try {
        const res = await fetch(`${API_URL}/api/v1/queue-status`);
        if (res.ok) setQueueInfo(await res.json());
      } catch { /* ignore network errors */ }
    };
    fetchQueue();
    const interval = setInterval(fetchQueue, 30000);
    return () => clearInterval(interval);
  }, [simulations, API_URL]);

  // Tick `now` every 60s so elapsed time updates for queued tasks
  useEffect(() => {
    const hasQueued = simulations.some((s) => s.status === 'queued');
    if (!hasQueued) return;
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, [simulations]);

  // Foam-Agent's HTML workflow report (output/.foamagent/workflow_report.html).
  // Fetched as text and shown in a sandboxed iframe: the report carries LLM
  // output and solver logs, and a blob: URL would run it with this app's
  // origin — able to read the signed-in session. An empty sandbox gives it an
  // opaque origin and no scripts; it needs neither (it ships its own strict
  // CSP and uses <details> for collapsing).
  const handleViewReport = async (simulation) => {
    try {
      const path = `${simulation.result_data.storage_base_path}/${simulation.result_data.workflow_report}`;
      const { data, error } = await supabase.storage.from('simulation_results').download(path);
      if (error) throw error;
      setReportView({ id: simulation.id, html: await data.text() });
    } catch (err) {
      toast.error(`${t.reportLoadFailed}: ${err.message || err}`);
    }
  };

  // Download ZIP
  const handleDownloadZip = async (simulation) => {
    try {
      const { data, error } = await supabase.storage
        .from('simulation_results')
        .download(simulation.result_data.zip_storage_path);
      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `results-${simulation.id}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading ZIP file:', error);
      toast.error(t.downloadError);
    }
  };

  // Soft delete: update Supabase directly (no API server dependency)
  const handleDelete = async (sim) => {
    const jobId = sim.id;
    // Optimistically remove from UI
    setSimulations((prev) => prev.filter((s) => s.id !== jobId));

    // Update deleted_at directly via Supabase client
    try {
      const { error } = await supabase
        .from('simulations')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', jobId)
        .eq('user_id', session.user.id);
      if (error) throw error;
    } catch (err) {
      // Failed → restore card immediately
      setSimulations((prev) => [sim, ...prev].sort((a, b) =>
        new Date(b.created_at) - new Date(a.created_at)
      ));
      toast.error(err.message);
      return;
    }

    // Success → show toast with undo button
    toast((toastObj) => (
      <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {t.taskDeletedToast}
        <button
          onClick={() => {
            handleRestore(sim);
            toast.dismiss(toastObj.id);
          }}
          style={{
            background: 'var(--accent)',
            color: '#ffffff',
            border: 'none',
            padding: '4px 10px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontWeight: 'bold',
            fontSize: '0.85rem',
          }}
        >
          {t.undoButton}
        </button>
      </span>
    ), { duration: UNDO_TOAST_DURATION });
  };

  // Restore a soft-deleted simulation via Supabase directly
  const handleRestore = async (sim) => {
    try {
      const { error } = await supabase
        .from('simulations')
        .update({ deleted_at: null })
        .eq('id', sim.id)
        .eq('user_id', session.user.id);
      if (error) throw error;
      // Success → add card back to UI
      setSimulations((prev) => [sim, ...prev].sort((a, b) =>
        new Date(b.created_at) - new Date(a.created_at)
      ));
      toast.success(t.taskRestoredToast);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCancel = async (sim) => {
    const jobId = sim.id;
    setCancellingJobs((prev) => new Set(prev).add(jobId));
    try {
      const response = await fetch(`${API_URL}/api/v1/simulations/${jobId}/cancel`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Cancel failed');
      }
      toast.success(t.taskCancelledToast);
    } catch (err) {
      toast.error(`${t.cancelFailedToast}: ${err.message}`);
    } finally {
      setCancellingJobs((prev) => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    }
  };

  // Checkpoint confirm
  const handleCheckpointConfirm = async (sim) => {
    const jobId = sim.id;
    setCheckpointActionJobs((prev) => new Set(prev).add(jobId));
    try {
      const response = await fetch(`${API_URL}/api/v1/simulations/${jobId}/stage/confirm`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Confirm failed');
      }
      toast.success(t.checkpointConfirmedToast);
    } catch (err) {
      toast.error(`${t.checkpointActionFailedToast}: ${err.message}`);
    } finally {
      setCheckpointActionJobs((prev) => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    }
  };

  // Checkpoint reject
  const handleCheckpointReject = async (sim) => {
    const jobId = sim.id;
    setCheckpointActionJobs((prev) => new Set(prev).add(jobId));
    try {
      const response = await fetch(`${API_URL}/api/v1/simulations/${jobId}/stage/reject`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Reject failed');
      }
      toast.success(t.checkpointRejectedToast);
    } catch (err) {
      toast.error(`${t.checkpointActionFailedToast}: ${err.message}`);
    } finally {
      setCheckpointActionJobs((prev) => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    }
  };

  // Toggle prompt expansion
  const togglePromptExpand = (simId) => {
    setExpandedPrompts((prev) => {
      const next = new Set(prev);
      if (next.has(simId)) {
        next.delete(simId);
      } else {
        next.add(simId);
      }
      return next;
    });
  };

  // Fetch simulations from Supabase (only non-deleted)
  async function getSimulations() {
    try {
      setLoading(true);
      const { data, error, status } = await supabase
        .from('simulations')
        .select('id, created_at, prompt, status, result_data, deleted_at, user_rating, user_comment, stage_ratings, pipeline_mode, pipeline_stage, pipeline_state')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (error && status !== 406) throw error;
      if (data) {
        setSimulations(data);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    getSimulations();
    const subscription = supabase
      .channel('public:simulations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'simulations', filter: `user_id=eq.${session.user.id}` },
        (payload) => {
          // Ignore events for deleted simulations
          if (payload.new?.deleted_at) return;

          if (payload.eventType === 'INSERT') {
            setSimulations((prev) => [payload.new, ...prev]);
            toast.success(t.taskQueuedToast);
          } else if (payload.eventType === 'UPDATE') {
            setSimulations((prev) =>
              prev.map((sim) => sim.id === payload.new.id ? { ...sim, ...payload.new } : sim)
            );
            // Updates also carry progress (pipeline_stage, every few minutes in
            // auto mode); only a status change is worth a toast.
            const prevStatus = toastedStatus.current.get(payload.new.id);
            toastedStatus.current.set(payload.new.id, payload.new.status);
            if (prevStatus !== payload.new.status) {
              toast.success(`${String(payload.new.id).substring(0,8)}... ${t.taskStatusUpdateToast}: ${payload.new.status}`);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [session, t.taskQueuedToast, t.taskStatusUpdateToast]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    // An attached case is a complete specification by itself, so the request
    // text becomes optional (Foam-Agent then runs it as supplied).
    if (!newPrompt.trim() && !caseFile) {
      toast.error(t.promptRequired);
      return;
    }
    if (caseFile && pipelineMode !== 'auto') {
      toast.error(t.caseUploadAutoOnly);
      return;
    }

    // Pre-check daily quota for platform-provided models (default + codex)
    if (modelChoice !== 'byok' && dailyUsage && dailyUsage.remaining <= 0) {
      toast.error(t.dailyUsageExhausted);
      return;
    }

    // Validate credentials for BYOK mode
    if (modelChoice === 'byok') {
      if (!apiKey.trim()) {
        toast.error(t.apiKeyRequired);
        return;
      }
      if (modelProvider === 'openai' && !apiKey.startsWith('sk-')) {
        toast.error(t.apiKeyInvalidOpenAI);
        return;
      }
      if (modelProvider === 'anthropic' && !apiKey.startsWith('sk-ant-')) {
        toast.error(t.apiKeyInvalidAnthropic);
        return;
      }
      // DeepSeek and Qwen keys have no universal prefix — just check non-empty (already done above)
    }

    const effectiveVersion = (modelVersion && modelVersion !== '__custom__') ? modelVersion : '';

    setLoading(true);
    try {
      // Upload mesh file to Supabase Storage first (if provided)
      let meshFileInfo = null;
      if (meshFile) {
        toast.loading(t.meshUploadUploading, { id: 'mesh-upload' });
        const meshStoragePath = `mesh_uploads/${session.user.id}/${Date.now()}_${meshFile.name}`;
        const { error: uploadError } = await supabase.storage
          .from('simulation_results')
          .upload(meshStoragePath, meshFile, { contentType: 'application/octet-stream', upsert: false });
        toast.dismiss('mesh-upload');
        if (uploadError) throw new Error(t.meshUploadFailed + ': ' + uploadError.message);
        toast.success(`${meshFile.name} (${(meshFile.size / 1024 / 1024).toFixed(1)} MB)`, { icon: '✓' });
        meshFileInfo = {
          storage_path: meshStoragePath,
          original_name: meshFile.name,
          size_bytes: meshFile.size,
        };
      }

      let caseArchiveInfo = null;
      if (caseFile) {
        toast.loading(t.caseUploadUploading, { id: 'case-upload' });
        const caseStoragePath = `case_uploads/${session.user.id}/${Date.now()}_${caseFile.name}`;
        const { error: caseError } = await supabase.storage
          .from('simulation_results')
          .upload(caseStoragePath, caseFile, { contentType: 'application/zip', upsert: false });
        toast.dismiss('case-upload');
        if (caseError) throw new Error(t.caseUploadFailed + ': ' + caseError.message);
        caseArchiveInfo = {
          storage_path: caseStoragePath,
          original_name: caseFile.name,
          size_bytes: caseFile.size,
        };
      }

      const requestBody = { prompt: newPrompt };
      if (solverBackend !== 'openfoam-v10') {
        requestBody.solver_backend = solverBackend;
      }
      // Build llm_config based on model choice
      if (modelChoice === 'default' && (codexToken || codexModel)) {
        // User selected non-default Codex model or provided own token
        const llmConfig = { model_provider: 'openai-codex' };
        if (codexModel) llmConfig.model_version = codexModel;
        if (codexToken) llmConfig.codex_token = codexToken;
        requestBody.llm_config = llmConfig;
      } else if (modelChoice === 'claude') {
        // Platform Claude subscription via claude-bridge (bridge-equipped workers only)
        requestBody.llm_config = {
          model_provider: 'claude-bridge',
          model_version: claudeModel || 'opus',
        };
      } else if (modelChoice === 'byok') {
        // BYOK: send user's provider + model + API key
        const llmConfig = {};
        if (modelProvider) llmConfig.model_provider = modelProvider;
        if (effectiveVersion) llmConfig.model_version = effectiveVersion;
        if (apiKey) llmConfig.api_key = apiKey;
        // OpenAI-compatible providers (DeepSeek, Qwen): include base_url for worker
        const baseUrl = OPENAI_COMPATIBLE_PROVIDERS[modelProvider];
        if (baseUrl) llmConfig.base_url = baseUrl;
        requestBody.llm_config = llmConfig;
      }
      // modelChoice === 'default': send NO llm_config → worker uses openai-codex/gpt-6-luna
      // Pre-run end time
      if (showPreRunSettings && preRunEndTime !== '') {
        requestBody.pre_run_end_time = parseInt(preRunEndTime, 10);
      }
      // Pipeline mode
      if (showPreRunSettings && pipelineMode === 'controlled') {
        requestBody.pipeline_mode = 'controlled';
        if (selectedCheckpoints.length > 0) {
          requestBody.checkpoints = selectedCheckpoints;
        }
      } else if (showPreRunSettings && pipelineMode === 'step' && stepModeAllowed) {
        // Step-by-step controlled mode (v2): the server picks its own checkpoints.
        requestBody.pipeline_mode = 'controlled';
        requestBody.step_mode = true;
      }
      // Custom mesh file
      if (meshFileInfo) {
        requestBody.mesh_file = meshFileInfo;
      }
      // Existing case to import
      if (caseArchiveInfo) {
        requestBody.case_archive = caseArchiveInfo;
      }
      // Custom timeout
      if (timeoutMinutes) {
        requestBody.timeout_minutes = parseInt(timeoutMinutes, 10);
      }
      if (studentClass && personalTask) {
        requestBody.personal_task = true;
      }

      const response = await fetch(`${API_URL}/api/v1/simulations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(requestBody),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to submit request');
      }
      setNewPrompt('');
      setApiKey('');
      setMeshFile(null);
      setCaseFile(null);
      fetchDailyUsage();  // refresh remaining count
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Filter simulations by status
  const filteredSimulations = simulations.filter((sim) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'active') return sim.status === 'queued' || sim.status === 'running' || sim.status === 'checkpoint';
    if (statusFilter === 'checkpoint') return sim.status === 'checkpoint';
    return sim.status === statusFilter;
  });

  // Count by status for filter tab badges
  const counts = {
    all: simulations.length,
    active: simulations.filter((s) => s.status === 'queued' || s.status === 'running' || s.status === 'checkpoint').length,
    completed: simulations.filter((s) => s.status === 'completed').length,
    failed: simulations.filter((s) => s.status === 'failed').length,
    checkpoint: simulations.filter((s) => s.status === 'checkpoint').length,
  };

  const filterTabs = [
    { key: 'all', label: t.filterAll },
    { key: 'active', label: t.filterActive },
    { key: 'completed', label: t.filterCompleted },
    { key: 'cancelled', label: t.filterCancelled },
    { key: 'failed', label: t.filterFailed },
  ];

  return (
    <>
      {/* Two-column layout */}
      <div className="dashboard-layout">
        {/* Left panel: task submission form */}
        <div className="dashboard-left">
          <h3>{t.newSimulationTitle}</h3>
          <form onSubmit={handleSubmit}>

          {/* Solver selector */}
          <div style={{ margin: '12px 0' }}>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.85rem', fontWeight: 600 }}>
              {t.builtInSolver}
            </label>
            <select
              value={solverBackend}
              onChange={(e) => setSolverBackend(e.target.value)}
              style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
            >
              <option value="openfoam-v10">{t.solverOpenFOAM}</option>
              <option value="amrex">{t.solverAMReX}</option>
            </select>
            {solverBackend === 'amrex' && (
              <small style={{ display: 'block', marginTop: '4px', color: 'var(--purple)', fontSize: '0.78rem' }}>
                {t.solverAMReXNote}
              </small>
            )}
          </div>

          {/* Model selection */}
          <div style={{ margin: '12px 0' }}>
            <button
              type="button"
              onClick={() => setShowModelSettings(!showModelSettings)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                cursor: 'pointer',
                padding: 0,
                fontSize: '0.9rem',
              }}
            >
              {showModelSettings ? '▼' : '▶'} {t.modelSettings}
            </button>

            {showModelSettings && (
              <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {/* Option 1: Codex (platform default) */}
                <label style={{
                  display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '10px 12px',
                  border: `1.5px solid ${modelChoice === 'default' ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: '6px', cursor: 'pointer',
                  background: modelChoice === 'default' ? 'var(--bg-tertiary)' : 'transparent',
                }}>
                  <input type="radio" name="modelChoice" value="default" checked={modelChoice === 'default'}
                    onChange={() => { setModelChoice('default'); setApiKey(''); }}
                    style={{ marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.modelChoiceDefault}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {dailyUsage?.exempt
                        ? (language === 'zh' ? '平台提供 · 管理员无限额' : 'Platform-provided · Admin unlimited')
                        : t.modelChoiceDefaultDesc.replace('{limit}', dailyUsage ? String(dailyUsage.limit) : '5')}
                    </div>
                  </div>
                </label>

                {/* Codex: model selector + optional own token */}
                {modelChoice === 'default' && (
                  <div style={{ marginLeft: '28px', marginBottom: '2px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {/* Codex model selector */}
                    <div>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
                        {language === 'zh' ? '模型版本' : 'Model Version'}
                      </label>
                      <select value={codexModel} onChange={(e) => setCodexModel(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>
                        {/* 2026-08-01: probed against the Codex subscription endpoint —
                            gpt-5.3-codex and gpt-5.2 are rejected by ChatGPT accounts, removed. */}
                        <option value="">gpt-6-luna ({language === 'zh' ? '默认，经济且效果好' : 'default, economical and strong'})</option>
                        <option value="gpt-5.6-sol">gpt-5.6-sol</option>
                        <option value="gpt-5.5">gpt-5.5</option>
                        <option value="gpt-5.4">gpt-5.4</option>
                      </select>
                    </div>
                    {/* Optional Codex token */}
                    <div>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
                        {t.codexTokenLabel}
                      </label>
                      <input type="password" className="inputField" value={codexToken}
                        onChange={(e) => setCodexToken(e.target.value)}
                        placeholder={t.codexTokenPlaceholder}
                        name="codex-oauth-token" autoComplete="one-time-code" data-1p-ignore data-lpignore="true"
                        style={{ marginBottom: '4px' }} />
                      <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{t.codexTokenHint}</small>
                    </div>
                  </div>
                )}

                {/* Option 2: Claude via platform subscription (claude-bridge) */}
                <label style={{
                  display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '10px 12px',
                  border: `1.5px solid ${modelChoice === 'claude' ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: '6px', cursor: 'pointer',
                  background: modelChoice === 'claude' ? 'var(--bg-tertiary)' : 'transparent',
                }}>
                  <input type="radio" name="modelChoice" value="claude" checked={modelChoice === 'claude'}
                    onChange={() => { setModelChoice('claude'); setApiKey(''); setCodexToken(''); }}
                    style={{ marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.modelChoiceClaude}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.modelChoiceClaudeDesc}</div>
                  </div>
                </label>

                {/* Claude: model selector */}
                {modelChoice === 'claude' && (
                  <div style={{ marginLeft: '28px', marginBottom: '2px' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
                      {language === 'zh' ? '模型版本' : 'Model Version'}
                    </label>
                    <select value={claudeModel} onChange={(e) => setClaudeModel(e.target.value)}
                      style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>
                      {/* haiku removed 2026-08-01: fails even the simplest cavity case
                          (stuck in reviewer rewrite loop until timeout, task #628) */}
                      <option value="">Opus 5.5 · high ({language === 'zh' ? '默认，最强' : 'default, most capable'})</option>
                      <option value="sonnet">Sonnet ({language === 'zh' ? '均衡' : 'balanced'})</option>
                    </select>
                  </div>
                )}

                {/* Option 3: BYOK */}
                <label style={{
                  display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '10px 12px',
                  border: `1.5px solid ${modelChoice === 'byok' ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: '6px', cursor: 'pointer',
                  background: modelChoice === 'byok' ? 'var(--bg-tertiary)' : 'transparent',
                }}>
                  <input type="radio" name="modelChoice" value="byok" checked={modelChoice === 'byok'}
                    onChange={() => { setModelChoice('byok'); setModelProvider('openai'); setModelVersion(''); setApiKey(''); setCodexToken(''); }}
                    style={{ marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.modelChoiceBYOK}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.modelChoiceBYOKDesc}</div>
                  </div>
                </label>

                {/* BYOK expanded: provider + model + key */}
                {modelChoice === 'byok' && (
                  <div style={{
                    marginLeft: '28px', padding: '10px 12px',
                    border: '1px solid var(--border)', borderRadius: '6px',
                    background: 'var(--bg-tertiary)',
                  }}>
                    {/* Provider */}
                    <div style={{ marginBottom: '8px' }}>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
                        {t.byokProviderLabel}
                      </label>
                      <select value={modelProvider}
                        onChange={(e) => {
                          const newProvider = e.target.value;
                          setModelProvider(newProvider);
                          // Auto-fill the provider's default model so users don't carry
                          // over a stale custom-typed model name (2026-05-21 incident:
                          // a user submitted provider=openai with model=qwen-plus from a
                          // previous attempt, which triggered confusing 401 responses).
                          const defaultModel = (MODEL_VERSIONS[newProvider] || []).find(m => m.isDefault);
                          setModelVersion(defaultModel ? defaultModel.value : '');
                          setApiKey('');
                        }}
                        style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
                      >
                        <option value="openai">OpenAI</option>
                        <option value="anthropic">Anthropic</option>
                        <option value="deepseek">DeepSeek</option>
                        <option value="qwen">Qwen (通义千问)</option>
                      </select>
                    </div>

                    {/* Model version */}
                    <div style={{ marginBottom: '8px' }}>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
                        {t.modelVersion}
                      </label>
                      {(() => {
                        const knownModels = MODEL_VERSIONS[modelProvider] || [];
                        const defaultModel = knownModels.find(m => m.isDefault);
                        const isCustom = modelVersion && !knownModels.some(m => m.value === modelVersion) && modelVersion !== '__custom__';
                        const selectStyle = { width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' };
                        return isCustom || modelVersion === '__custom__' ? (
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <input className="inputField" value={modelVersion === '__custom__' ? '' : modelVersion}
                              onChange={(e) => setModelVersion(e.target.value)}
                              placeholder={language === 'zh' ? '输入模型 ID，如 gpt-5.4' : 'Enter model ID, e.g. gpt-5.4'}
                              name="llm-model-version" autoComplete="one-time-code" data-1p-ignore data-lpignore="true"
                              style={{ flex: 1 }} />
                            <button type="button" onClick={() => setModelVersion('')}
                              style={{ padding: '4px 10px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                              ← {language === 'zh' ? '列表' : 'List'}
                            </button>
                          </div>
                        ) : (
                          <select value={modelVersion} onChange={(e) => setModelVersion(e.target.value)} style={selectStyle}>
                            <option value="">{defaultModel ? `${defaultModel.value} (${language === 'zh' ? '默认' : 'default'})` : ''}</option>
                            {knownModels.filter(m => !m.isDefault).map(m => (
                              <option key={m.value} value={m.value}>{m.label}</option>
                            ))}
                            <option value="__custom__">{language === 'zh' ? '— 自定义模型 —' : '— Custom model —'}</option>
                          </select>
                        );
                      })()}
                    </div>

                    {/* API Key (required for BYOK) */}
                    <div style={{ marginBottom: '4px' }}>
                      <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.82rem', fontWeight: 600 }}>
                        {t.apiKey}
                      </label>
                      <input type="password" className="inputField" value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={
                          modelProvider === 'openai' ? 'sk-...' :
                          modelProvider === 'anthropic' ? 'sk-ant-...' :
                          modelProvider === 'deepseek' ? 'sk-...' :
                          'sk-...'
                        }
                        name="llm-api-key" autoComplete="one-time-code" data-1p-ignore data-lpignore="true"
                        style={{ marginBottom: '4px' }} />
                      <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{t.apiKeyHint}</small>
                    </div>
                    {modelProvider === 'deepseek' && (
                      <div style={{
                        marginTop: '8px', padding: '8px 10px',
                        borderRadius: '4px',
                        background: 'var(--bg-warning, #fff3cd)',
                        color: 'var(--text-warning, #856404)',
                        fontSize: '0.78rem', lineHeight: '1.4',
                        border: '1px solid var(--border-warning, #ffeaa7)',
                      }}>
                        {language === 'zh'
                          ? '⚠️ DeepSeek V4 模型默认开启 thinking mode，与本平台所需的结构化输出 (tool_choice) 不兼容。提交会在 planner 阶段立即失败。建议改用 OpenAI 或 Anthropic。'
                          : '⚠️ DeepSeek V4 models default to thinking mode, which is incompatible with the structured output (tool_choice) this platform requires. Submissions will fail immediately at the planner stage. Please use OpenAI or Anthropic instead.'}
                      </div>
                    )}
                  </div>
                )}
                <div style={{ textAlign: 'right', marginTop: '8px' }}>
                  <button type="button" onClick={saveModelSettings}
                    style={{
                      padding: '4px 14px', fontSize: '0.78rem',
                      background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
                      border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                    }}>
                    {t.saveModelSettings}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Pre-run settings collapsible */}
          <div style={{ margin: '12px 0' }}>
            <button
              type="button"
              onClick={() => setShowPreRunSettings(!showPreRunSettings)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                cursor: 'pointer',
                padding: 0,
                fontSize: '0.9rem',
              }}
            >
              {showPreRunSettings ? '▼' : '▶'} {t.preRunSettings} {t.preRunHint}
            </button>

            {showPreRunSettings && (
              <div style={{
                marginTop: '10px',
                padding: '14px',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                background: 'var(--bg-tertiary)',
              }}>
                {/* Pipeline mode selector */}
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.85rem', fontWeight: 600 }}>
                  {t.pipelineMode}
                </label>
                <select
                  value={pipelineMode}
                  onChange={(e) => setPipelineMode(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: '4px', border: '1px solid var(--border)', marginBottom: '12px' }}
                >
                  <option value="auto">{t.pipelineModeAuto}</option>
                  <option value="controlled">{t.pipelineModeControlled}</option>
                  {stepModeAllowed && <option value="step">{ts.modeOption}</option>}
                </select>
                {pipelineMode === 'step' && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '-6px 0 12px', lineHeight: 1.5 }}>
                    {ts.modeHint}
                  </p>
                )}

                {/* Checkpoint selectors (only for controlled mode) */}
                {pipelineMode === 'controlled' && (
                  <div style={{ marginBottom: '12px' }}>
                    <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: 600 }}>
                      {t.pipelineCheckpoints}
                    </label>
                    {[
                      { value: 'files_review', label: t.pipelineCheckpointFiles },
                      { value: 'pre_run_review', label: t.pipelineCheckpointPreRun },
                    ].map(({ value, label }) => (
                      <label key={value} style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', fontSize: '0.85rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={selectedCheckpoints.includes(value)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCheckpoints((prev) => [...prev, value]);
                            } else {
                              setSelectedCheckpoints((prev) => prev.filter((c) => c !== value));
                            }
                          }}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                )}

                {/* Pre-run steps (only for controlled mode — auto mode doesn't use pre-run) */}
                {pipelineMode === 'controlled' && (
                  <>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.85rem', fontWeight: 600 }}>
                      {t.preRunSteps}
                    </label>
                    <select
                      value={preRunEndTime}
                      onChange={(e) => setPreRunEndTime(e.target.value)}
                      style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
                    >
                      <option value="1">{t.preRunSingleStep}</option>
                      <option value="10">{t.preRun10Steps}</option>
                      <option value="100">{t.preRun100Steps}</option>
                    </select>
                  </>
                )}

                {/* Timeout selector */}
                <label style={{ fontSize: '0.82rem', fontWeight: 500, marginTop: '8px' }}>{t.timeoutLabel}</label>
                <select
                  value={timeoutMinutes}
                  onChange={(e) => setTimeoutMinutes(e.target.value)}
                  style={{ width: '100%', padding: '8px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
                >
                  <option value="">{t.timeoutDefault}</option>
                  <option value="20">20 min</option>
                  <option value="40">40 min</option>
                  <option value="60">60 min</option>
                  <option value="120">120 min</option>
                </select>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '6px 0 0', lineHeight: 1.5 }}>
                  {t.resourceHint}
                </p>

                <div style={{ textAlign: 'right', marginTop: '8px' }}>
                  <button type="button" onClick={saveExecutionSettings}
                    style={{
                      padding: '4px 14px', fontSize: '0.78rem',
                      background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
                      border: '1px solid var(--border)', borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                    }}>
                    {t.saveExecutionSettings}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mesh file upload — styled like model settings toggle */}
          <div style={{ margin: '8px 0' }}>
            <button
              type="button"
              onClick={() => !meshFile && document.getElementById('mesh-file-input')?.click()}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                cursor: 'pointer',
                padding: 0,
                fontSize: '0.9rem',
              }}
            >
              {meshFile ? '▼' : '▶'} {t.meshUploadLabel}
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginLeft: '6px' }}>
                {t.meshUploadHint}
              </span>
            </button>
            <input
              id="mesh-file-input"
              type="file"
              accept=".msh"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!file.name.toLowerCase().endsWith('.msh')) {
                  toast.error(t.meshUploadInvalidType);
                  e.target.value = '';
                  return;
                }
                if (file.size > 100 * 1024 * 1024) {
                  toast.error(t.meshUploadTooLarge);
                  e.target.value = '';
                  return;
                }
                setMeshFile(file);
                e.target.value = '';
              }}
            />
            {meshFile && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                marginTop: '6px', fontSize: '0.85rem',
                padding: '6px 10px', background: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-md)', border: '1px solid var(--accent)',
              }}>
                <span style={{ color: 'var(--success, #22c55e)' }}>&#10003;</span>
                <span>{meshFile.name}</span>
                <span style={{ color: 'var(--text-muted)' }}>
                  ({(meshFile.size / (1024 * 1024)).toFixed(1)} MB)
                </span>
                <button type="button" onClick={() => setMeshFile(null)}
                  style={{
                    marginLeft: 'auto', fontSize: '0.78rem',
                    padding: '2px 10px', cursor: 'pointer',
                    background: 'none', border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)', color: 'var(--text-secondary)',
                  }}
                >{t.meshUploadRemove}</button>
              </div>
            )}
          </div>

          {/* Existing case upload — Foam-Agent imports, repairs if needed, and runs it */}
          <div style={{ margin: '8px 0' }}>
            <button
              type="button"
              onClick={() => !caseFile && document.getElementById('case-file-input')?.click()}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                cursor: 'pointer',
                padding: 0,
                fontSize: '0.9rem',
              }}
            >
              {caseFile ? '▼' : '▶'} {t.caseUploadLabel}
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginLeft: '6px' }}>
                {t.caseUploadHint}
              </span>
            </button>
            <input
              id="case-file-input"
              type="file"
              accept=".zip,application/zip"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (!file.name.toLowerCase().endsWith('.zip')) {
                  toast.error(t.caseUploadInvalidType);
                  e.target.value = '';
                  return;
                }
                if (file.size > 100 * 1024 * 1024) {
                  toast.error(t.caseUploadTooLarge);
                  e.target.value = '';
                  return;
                }
                setCaseFile(file);
                e.target.value = '';
              }}
            />
            {caseFile && (
              <>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  marginTop: '6px', fontSize: '0.85rem',
                  padding: '6px 10px', background: 'var(--bg-tertiary)',
                  borderRadius: 'var(--radius-md)', border: '1px solid var(--accent)',
                }}>
                  <span style={{ color: 'var(--success, #22c55e)' }}>&#10003;</span>
                  <span>{caseFile.name}</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    ({(caseFile.size / (1024 * 1024)).toFixed(1)} MB)
                  </span>
                  <button type="button" onClick={() => setCaseFile(null)}
                    style={{
                      marginLeft: 'auto', fontSize: '0.78rem',
                      padding: '2px 10px', cursor: 'pointer',
                      background: 'none', border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)', color: 'var(--text-secondary)',
                    }}
                  >{t.meshUploadRemove}</button>
                </div>
                <div style={{ marginTop: '6px', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  {t.caseUploadExplain}
                </div>
              </>
            )}
          </div>

          <textarea
            className="inputField prompt-textarea"
            placeholder={t.promptPlaceholder}
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            rows="8"
          />
          {showHeavyPromptHint && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
              margin: '6px 0 0', padding: '8px 12px', fontSize: '0.82rem', lineHeight: 1.5,
              borderRadius: '6px', border: '1px solid rgba(210, 153, 34, 0.4)',
              background: 'var(--warning-subtle)', color: 'var(--text-primary)',
            }}>
              <span style={{ flex: '1 1 260px' }}>{t.heavyPromptHint}</span>
              <button type="button" className="checkpoint-btn checkpoint-btn--browse"
                onClick={() => setTimeoutMinutes('120')}>
                {t.heavyPromptSet120}
              </button>
            </div>
          )}

          {/* Prompt examples */}
          <div className="prompt-examples">
            <small className="prompt-examples-title">
              {t.examplesTitle}
              <span style={{ fontWeight: 'normal', color: 'var(--text-muted)', marginLeft: '8px' }}>
                {t.examplesHint}{' '}
                <a href="https://huggingface.co/datasets/LeoYML/FoamGPT"
                   target="_blank" rel="noopener noreferrer"
                   style={{ color: 'var(--accent)' }}>
                  {t.examplesLinkText}
                </a>
              </span>
            </small>
            <div className="prompt-examples-list">
              {promptExamples.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  className="prompt-example-chip"
                  title={ex.description[language]}
                  onClick={() => setNewPrompt(ex.prompt)}
                >
                  <span className="chip-tag">{ex.tag[language]}</span>
                  <span className="chip-label">{ex.label[language]}</span>
                  <span className="chip-solver">{ex.solver}</span>
                </button>
              ))}
            </div>
          </div>

          {dailyUsage && modelChoice !== 'byok' && !dailyUsage.exempt && (
            <div style={{
              fontSize: '0.78rem', textAlign: 'center', marginBottom: '6px',
              color: dailyUsage.remaining <= 0 ? 'var(--danger)' : dailyUsage.remaining <= 2 ? 'var(--warning)' : 'var(--text-secondary)',
            }}>
              {t.dailyUsage.replace('{used}', String(dailyUsage.used)).replace('{limit}', String(dailyUsage.limit))}
            </div>
          )}
          {studentClass && (
            <div className={`class-submit-note${personalTask ? ' class-submit-note--personal' : ''}`}>
              <div>{personalTask ? tc.submitPersonal : tc.submitVisible.replace('{name}', studentClass.name || '')}</div>
              <label className="class-consent-check">
                <input type="checkbox" checked={personalTask} onChange={(e) => setPersonalTask(e.target.checked)} />
                <span>{tc.personalCheckbox}</span>
              </label>
            </div>
          )}
          <button className="button-block" type="submit" disabled={loading || (!newPrompt.trim() && !caseFile) || (modelChoice !== 'byok' && dailyUsage && dailyUsage.remaining <= 0)}>
            {loading ? t.submittingButton : t.submitButton}
          </button>
          </form>
        </div>

        {/* Right panel: history */}
        <div className="dashboard-right">
          <h3>{t.historyTitle}</h3>

        {/* Filter tabs */}
        <div className="filter-tabs">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              className={`filter-tab ${statusFilter === tab.key ? 'filter-tab-active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              {tab.label}
              {counts[tab.key] > 0 && (
                <span className="filter-count">{counts[tab.key]}</span>
              )}
            </button>
          ))}
        </div>

        {loading && simulations.length === 0 ? (
          <p>{t.loadingHistory}</p>
        ) : simulations.length === 0 ? (
          <p>{t.noHistory}</p>
        ) : filteredSimulations.length === 0 ? (
          <p>{t.noMatchingHistory}</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {filteredSimulations.map((sim) => {
              const isExpanded = expandedPrompts.has(sim.id);
              const promptText = sim.prompt || '';
              const needsTruncation = promptText.length > PROMPT_TRUNCATE_LENGTH;
              const displayPrompt = needsTruncation && !isExpanded
                ? promptText.substring(0, PROMPT_TRUNCATE_LENGTH) + '...'
                : promptText;

              return (
                <li key={sim.id} className="simulation-card">
                  <div className="card-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
                      <h4>{t.case} #{String(sim.id).substring(0, 8)}</h4>
                      <span className={`status-badge status-${sim.status}`}>
                        {sim.status}
                      </span>
                      {sim.status === 'queued' && (() => {
                        const elapsed = Math.floor((now - new Date(sim.created_at).getTime()) / 60000);
                        const pos = queueInfo?.queued_ids?.indexOf(String(sim.id));
                        const posNum = pos !== undefined && pos >= 0 ? pos + 1 : null;
                        return (
                          <span style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            fontFamily: 'var(--font-mono)',
                          }}>
                            {posNum ? t.queuePosition.replace('{n}', posNum) : ''}
                            {posNum ? ' · ' : ''}
                            {elapsed >= 1
                              ? t.queueElapsed.replace('{min}', elapsed)
                              : t.queueElapsedShort}
                          </span>
                        );
                      })()}
                      {sim.pipeline_stage && (sim.pipeline_mode === 'controlled'
                        || (sim.status === 'running' && sim.pipeline_stage.startsWith('auto_'))) && (
                        <span style={{
                          fontSize: '0.75rem',
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text-secondary)',
                          background: 'var(--bg-tertiary)',
                          padding: '2px 8px',
                          borderRadius: '10px',
                        }}>
                          {stageLabel(sim.pipeline_stage)}
                        </span>
                      )}
                      {(sim.class_id || classJobIds.has(sim.id)) && (
                        <span className="class-badge" title={tc.classBadgeTitle}>{tc.classBadge}</span>
                      )}
                      {storageUsage?.per_task?.[String(sim.id)] && (
                        <span className="case-storage-badge">
                          {formatFileSize(storageUsage.per_task[String(sim.id)])}
                        </span>
                      )}
                    </div>
                    {(sim.status === 'queued' || sim.status === 'running') && (
                      <button
                        className="cancel-button"
                        onClick={() => handleCancel(sim)}
                        disabled={cancellingJobs.has(sim.id)}
                      >
                        {cancellingJobs.has(sim.id) ? t.cancellingButton : t.cancelButton}
                      </button>
                    )}
                    {sim.status !== 'running' && sim.status !== 'queued' && sim.status !== 'checkpoint' && (
                      <button className="delete-button" onClick={() => handleDelete(sim)}>
                        {t.deleteButton}
                      </button>
                    )}
                  </div>
                  <div className="card-body">
                    <p className="card-prompt">
                      <strong>{t.demand}:</strong>{' '}
                      {displayPrompt}
                      {needsTruncation && (
                        <button className="expand-button" onClick={() => togglePromptExpand(sim.id)}>
                          {isExpanded ? t.showLess : t.showMore}
                        </button>
                      )}
                    </p>
                    <div className="card-time-row">
                      <small>
                        {t.time}: {new Date(sim.created_at).toLocaleString()}
                        {(() => {
                          const days = getDaysUntilExpiry(sim);
                          if (days === null) return null;
                          return (
                            <span className={`expiry-badge${days <= 3 ? ' expiry-urgent' : ''}`}>
                              {days <= 0
                                ? t.expiresToday
                                : t.expiresInDays.replace('{days}', days)}
                            </span>
                          );
                        })()}
                      </small>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        {(sim.status === 'completed' || sim.status === 'failed' || sim.status === 'cancelled') && sim.result_data?.file_tree && (
                          <button
                            className="browse-files-button"
                            onClick={() => {
                              setSelectedSimulation(sim);
                              setShowFileBrowser(true);
                            }}
                          >
                            {t.browseFilesButton}
                          </button>
                        )}
                        {sim.result_data?.workflow_report && sim.result_data?.storage_base_path && (
                          <button
                            className="download-link"
                            onClick={() => handleViewReport(sim)}
                            style={{ cursor: 'pointer', border: 'none' }}
                          >
                            {t.viewReport}
                          </button>
                        )}
                        {sim.result_data?.zip_storage_path && (
                          <button
                            className="download-link"
                            onClick={() => handleDownloadZip(sim)}
                            style={{ cursor: 'pointer', border: 'none' }}
                          >
                            {t.downloadButton}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Step-by-step mode (v2): progress strip and review entry point */}
                    {isStepModeTask(sim) && (
                      <div className={`step-card${sim.status === 'checkpoint' ? ' step-card--review' : ''}`}>
                        <StepProgress sim={sim} language={language} />
                        <div className="step-card-actions">
                          {sim.status === 'checkpoint' ? (
                            <button type="button" className="step-review-btn" onClick={() => setStepReviewId(sim.id)}>
                              {ts.reviewButton}
                            </button>
                          ) : (sim.pipeline_state?.steps && Object.keys(sim.pipeline_state.steps).length > 0) && (
                            <button type="button" className="browse-files-button" onClick={() => setStepReviewId(sim.id)}>
                              {ts.viewStepsButton}
                            </button>
                          )}
                          {sim.status === 'checkpoint' && sim.result_data?.file_tree && (
                            <button
                              type="button"
                              className="checkpoint-btn checkpoint-btn--browse step-card-browse"
                              onClick={() => {
                                setSelectedSimulation(sim);
                                setShowFileBrowser(true);
                              }}
                            >
                              {t.browseFilesButton}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Warning — a completed run that carries a caveat, e.g. the
                        solver finished but visualization hit the time limit. */}
                    {sim.status === 'completed' && sim.result_data?.warning && (
                      <div style={{
                        marginTop: '8px',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        fontSize: '0.9rem',
                        lineHeight: 1.5,
                        border: '1px solid rgba(255, 193, 7, 0.35)',
                        background: 'rgba(255, 193, 7, 0.08)',
                        color: 'var(--warning, #b8860b)',
                      }}>
                        <strong>{t.warningLabel}:</strong>{' '}
                        {sim.result_data.warning_category === 'visualization_timeout'
                          ? t.warnVisualizationTimeout
                          : sim.result_data.warning_category === 'visualization_failed'
                            ? t.warnVisualizationFailed
                            : sim.result_data.warning}
                      </div>
                    )}

                    {/* Error reason — shown for failed/cancelled tasks */}
                    {(sim.status === 'failed' || sim.status === 'cancelled') && sim.result_data?.error && (
                      <div style={{
                        marginTop: '8px',
                        padding: '8px 12px',
                        fontSize: '0.82rem',
                        borderRadius: '6px',
                        border: '1px solid rgba(220, 53, 69, 0.3)',
                        background: 'rgba(220, 53, 69, 0.06)',
                        color: 'var(--danger, #dc3545)',
                      }}>
                        <strong>{t.errorReason}:</strong>{' '}
                        {/* Show localized message for known error categories */}
                        {sim.result_data.error_category === 'codex_quota_exceeded'
                          ? (sim.result_data.quota_resets_at
                            // The weekly limit can be days away; say when, in the viewer's time zone.
                            ? t.errorCodexQuotaUntil.replace('{time}', new Date(sim.result_data.quota_resets_at).toLocaleString())
                            : t.errorCodexQuota)
                          : sim.result_data.error_category === 'rate_limit' ? t.errorRateLimit
                          : sim.result_data.error_category === 'auth_error' ? t.errorAuth
                          : sim.result_data.error_category === 'auth_error_platform' ? t.errorAuthPlatform
                          : sim.result_data.error_category === 'auth_error_byok' ? t.errorAuthByok
                          : sim.result_data.error_category === 'bridge_auth_error' ? t.errorBridgeAuth
                          : sim.result_data.error_category === 'bridge_quota_exceeded' ? t.errorBridgeQuota
                          : sim.result_data.error_category === 'llm_upstream_error' ? t.errorLlmUpstream
                          : sim.result_data.error_category === 'llm_response_error' ? t.errorLlmResponse
                          : sim.result_data.error_category === 'repair_no_progress' ? t.errorRepairNoProgress
                          : sim.result_data.error_category === 'review_loop_exhausted' ? t.errorReviewExhausted
                          : sim.result_data.error_category === 'static_review_failed' ? t.errorStaticReview
                          : sim.result_data.error_category === 'preparation_failed' ? t.errorPreparation
                          : sim.result_data.error_category === 'platform_resources' ? t.errorPlatformResources
                          : sim.result_data.error_category === 'case_import_failed' ? t.errorCaseImportFailed
                          : sim.result_data.error_category === 'case_target_mismatch' ? t.errorCaseTargetMismatch
                          : sim.result_data.error_category === 'case_archive_rejected' ? t.errorCaseArchiveRejected
                          : sim.result_data.error_category === 'case_archive_download_failed' ? t.errorCaseArchiveDownload
                          : sim.result_data.error_category === 'mesh_download_failed' ? t.errorMeshDownload
                          : sim.result_data.error_category === 'pre_run_no_progress' ? t.errorPreRunNoProgress
                          : sim.result_data.error_category === 'pre_run_exhausted' ? t.errorPreRunExhausted
                          : sim.result_data.error_category === 'timeout' ? t.errorTimeout
                          : sim.result_data.error_category === 'oom' ? t.errorOOM
                          : sim.result_data.error_category === 'disk_exceeded' ? t.errorDiskExceeded
                          : sim.result_data.error_category === 'config_error' ? t.errorConfigError
                          : isStepModeTask(sim) ? stepErrorText(sim.result_data.error)
                          : sim.result_data.error}
                        {isStepModeTask(sim) && failedStageText(sim, ts) && (
                          <div style={{ marginTop: 4 }}>
                            <strong>{ts.failedAtLabel}:</strong> {failedStageText(sim, ts)}
                          </div>
                        )}
                        {/* 失败后案例体检提示(worker case_lint):死因附近的可行动线索 */}
                        {Array.isArray(sim.result_data.lint_hints) && sim.result_data.lint_hints.length > 0 && (
                          <ul style={{ margin: '8px 0 0', paddingLeft: '18px', color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                            {sim.result_data.lint_hints.map((h, i) => <li key={i} style={{ marginBottom: 4 }}>{h}</li>)}
                          </ul>
                        )}
                      </div>
                    )}

                    {/* Checkpoint panel — controlled pipeline mode (v1; v2 uses StepReview) */}
                    {sim.status === 'checkpoint' && !isStepModeTask(sim) && (
                      <div style={{
                        marginTop: '12px',
                        padding: '12px',
                        border: '1px solid rgba(210, 153, 34, 0.4)',
                        borderRadius: '6px',
                        background: 'var(--warning-subtle)',
                      }}>
                        <div style={{ fontWeight: 600, marginBottom: '8px', color: 'var(--warning)' }}>
                          {t.pipelineStages[sim.pipeline_stage] || sim.pipeline_stage}
                        </div>
                        {sim.result_data?.checkpoint_data && (
                          <div style={{ fontSize: '0.85rem', marginBottom: '8px' }}>
                            <div>
                              <strong>{t.checkpointOriginalEndTime}:</strong>{' '}
                              {sim.result_data.checkpoint_data.original_end_time}
                            </div>
                            <div>
                              <strong>{t.checkpointPreRunEndTime}:</strong>{' '}
                              {sim.result_data.checkpoint_data.pre_run_end_time}
                            </div>
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                          {sim.result_data?.file_tree && (
                            <button
                              className="checkpoint-btn checkpoint-btn--browse"
                              onClick={() => {
                                setSelectedSimulation(sim);
                                setShowFileBrowser(true);
                              }}
                            >
                              {sim.pipeline_stage === 'files_review' ? t.browseFilesReviewButton
                                : sim.pipeline_stage === 'pre_run_review' ? t.browsePreRunButton
                                : t.browseFilesButton}
                            </button>
                          )}
                          <button
                            className="checkpoint-btn checkpoint-btn--confirm"
                            onClick={() => handleCheckpointConfirm(sim)}
                            disabled={checkpointActionJobs.has(sim.id)}
                          >
                            {checkpointActionJobs.has(sim.id) ? t.checkpointConfirmingButton : t.checkpointConfirmButton}
                          </button>
                          <button
                            className="checkpoint-btn checkpoint-btn--reject"
                            onClick={() => handleCheckpointReject(sim)}
                            disabled={checkpointActionJobs.has(sim.id)}
                          >
                            {t.checkpointRejectButton}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </div>

      {/* Workflow report modal */}
      {reportView && (
        <div className="file-browser-modal-overlay" onClick={() => setReportView(null)}>
          <div className="file-browser-modal" onClick={(e) => e.stopPropagation()}>
            <div className="file-browser-header">
              <h3>{t.reportTitle} · #{reportView.id}</h3>
              <button className="file-browser-close" onClick={() => setReportView(null)}>×</button>
            </div>
            <iframe
              title={t.reportTitle}
              sandbox=""
              srcDoc={reportView.html}
              style={{ flex: 1, width: '100%', minHeight: '70vh', border: 'none', background: '#fff' }}
            />
          </div>
        </div>
      )}

      {/* Step review panel — step-by-step controlled mode (v2). Reads the task from
          the live list so realtime updates (stage changes, new images) show up. */}
      {stepReviewId !== null && (() => {
        const reviewSim = simulations.find((s) => s.id === stepReviewId);
        if (!reviewSim || !isStepModeTask(reviewSim)) return null;
        return (
          <StepReview
            sim={reviewSim}
            language={language}
            apiUrl={API_URL}
            accessToken={session.access_token}
            onClose={() => setStepReviewId(null)}
          />
        );
      })()}

      {/* File browser modal (works for completed and checkpoint status) */}
      {showFileBrowser && selectedSimulation && selectedSimulation.result_data?.file_tree && (
        <FileBrowser
          jobId={selectedSimulation.id}
          accessToken={session.access_token}
          fileTree={selectedSimulation.result_data.file_tree}
          storageBasePath={selectedSimulation.result_data.storage_base_path}
          language={language}
          apiUrl={API_URL}
          userRating={selectedSimulation.user_rating}
          userComment={selectedSimulation.user_comment}
          stageRatings={selectedSimulation.stage_ratings}
          pipelineStage={selectedSimulation.pipeline_stage || (selectedSimulation.status === 'completed' ? 'completed' : null)}
          pipelineMode={selectedSimulation.pipeline_mode}
          onClose={() => {
            setShowFileBrowser(false);
            setSelectedSimulation(null);
          }}
        />
      )}
    </>
  );
}
