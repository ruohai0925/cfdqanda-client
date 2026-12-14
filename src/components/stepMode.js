// Step-by-step controlled mode (v2): shared strings and helpers.
// Data contract: docs/active/step-mode-contract.md (pipeline_state.version == 2).

export const STEP_KEYS = ['mesh', 'setup', 'run', 'viz'];

// Review checkpoints -> the step under review.
export const REVIEW_STAGE_STEP = {
  mesh_review: 'mesh',
  setup_review: 'setup',
  run_failed: 'run',
  viz_review: 'viz',
};

// Running stages -> the step being worked on (step_revising is resolved from history).
const RUNNING_STAGE_STEP = {
  step_generating: 'mesh',
  step_meshing: 'mesh',
  step_running: 'run',
  step_visualizing: 'viz',
};

export const COMMENT_MAX = 2000;

export function isStepModeTask(sim) {
  return sim?.pipeline_mode === 'controlled' && sim?.pipeline_state?.version === 2;
}

// The step the task is on right now (or was on when it stopped).
export function currentStep(sim) {
  const stage = sim?.pipeline_stage;
  const state = sim?.pipeline_state || {};
  if (REVIEW_STAGE_STEP[stage]) return REVIEW_STAGE_STEP[stage];
  if (RUNNING_STAGE_STEP[stage]) return RUNNING_STAGE_STEP[stage];
  if (stage === 'step_revising') {
    const history = Array.isArray(state.history) ? state.history : [];
    const last = history[history.length - 1];
    if (last && STEP_KEYS.includes(last.step)) return last.step;
  }
  // Fall back to the furthest step that has data.
  const steps = state.steps || {};
  for (let i = STEP_KEYS.length - 1; i >= 0; i -= 1) {
    if (steps[STEP_KEYS[i]]) return STEP_KEYS[i];
  }
  return 'mesh';
}

// Per-step display state: done | active | review | failed | pending.
export function stepStates(sim) {
  const steps = sim?.pipeline_state?.steps || {};
  const status = sim?.status;
  const stage = sim?.pipeline_stage;
  const result = {};
  if (status === 'completed') {
    STEP_KEYS.forEach((k) => { result[k] = 'done'; });
    return result;
  }
  const cur = currentStep(sim);
  const curIdx = STEP_KEYS.indexOf(cur);
  STEP_KEYS.forEach((k, i) => {
    if (i < curIdx || steps[k]?.status === 'approved') {
      result[k] = 'done';
    } else if (i > curIdx) {
      result[k] = 'pending';
    } else if (status === 'failed' || status === 'cancelled' || stage === 'run_failed'
      || steps[k]?.status === 'failed' || (k === 'mesh' && stage === 'mesh_review' && steps.mesh?.error)) {
      result[k] = 'failed';
    } else if (status === 'checkpoint') {
      result[k] = 'review';
    } else {
      result[k] = 'active';
    }
  });
  return result;
}

// Every version of a step that has images, oldest first: [{iteration, images}].
// Later versions carry their images on their history entry (revise / request /
// generated); the step itself holds the current version's images.
export function imageVersions(state, step) {
  const byIteration = new Map();
  const history = Array.isArray(state?.history) ? state.history : [];
  history.forEach((h) => {
    if (h?.step === step && Number.isFinite(h.iteration) && Array.isArray(h.images) && h.images.length > 0) {
      byIteration.set(h.iteration, h.images);
    }
  });
  const cur = state?.steps?.[step];
  if (cur && Array.isArray(cur.images) && cur.images.length > 0) {
    byIteration.set(Number.isFinite(cur.iteration) ? cur.iteration : 1, cur.images);
  }
  return [...byIteration.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([iteration, images]) => ({ iteration, images }));
}

// Stage a failed step-mode task stopped at (result_data.failed_stage, written by the worker).
export function failedStageText(sim, t) {
  const stage = sim?.result_data?.failed_stage;
  if (!stage) return null;
  return t.failedStages[stage] || t.stageLabels[stage] || stage;
}

// Older workers wrote "Pipeline error at stage 'None': ..." for step-mode jobs.
export function stepErrorText(error) {
  return String(error || '').replace(/^Pipeline error at stage '[^']*':\s*/, '');
}

export const stepStrings = {
  zh: {
    modeOption: '分步模式：网格 → 条件 → 求解 → 可视化',
    modeHint: '每一步先给草稿：你审阅网格、边界/初始条件和结果图，满意就批准进入下一步，不满意就用一句话说明怎么改。',
    stepLabels: { mesh: '网格', setup: '条件', run: '求解', viz: '可视化' },
    stageLabels: {
      step_generating: '生成算例文件中',
      step_meshing: '生成网格中',
      mesh_review: '网格待审阅',
      step_revising: '按意见修改中',
      setup_review: '条件待审阅',
      step_running: '求解中',
      run_failed: '求解失败，待处理',
      step_visualizing: '生成图片中',
      viz_review: '结果图待审阅',
    },
    reviewButton: '审阅',
    viewStepsButton: '查看各步骤',
    reviewTitle: '分步审阅',
    close: '关闭',
    tabs: { mesh: '网格', setup: '条件', run: '求解', viz: '结果图', history: '修改记录' },
    version: '第 {n} 版',
    noData: '这一步还没有内容。',
    // running banners
    busy: {
      step_generating: '正在根据需求生成算例文件…',
      step_meshing: '正在生成网格并检查质量…',
      step_revising: '正在按你的意见修改…',
      step_running: '求解器运行中…',
      step_visualizing: '正在出图…',
    },
    waitingWorker: '已提交，等待处理…',
    // mesh
    meshQuality: '网格质量（checkMesh）',
    metric: '指标',
    value: '数值',
    threshold: 'checkMesh 判定线',
    cells: '单元数',
    faces: '面数',
    points: '点数',
    nonOrthoMax: '最大非正交性',
    nonOrthoAvg: '平均非正交性',
    skewnessMax: '最大偏斜度',
    aspectRatioMax: '最大长宽比',
    verdict: '结论',
    checksFailed: '未通过的检查',
    patches: '边界（patch）',
    patch: 'patch',
    surface: '曲面拓扑',
    meshError: '网格生成失败',
    meshErrorHint: '下面是日志末尾。可以用一句话说明怎么改（例如"把圆柱附近的径向网格减少一半"），或者放弃任务。',
    images: '图片',
    imageLoadFailed: '图片加载失败',
    clickToEnlarge: '点击放大',
    captionWords: { overview: '全景', 'near body': '物体附近' },
    // setup
    conditions: '边界条件与初始条件',
    field: '场',
    internalField: '初始场（internalField）',
    notSet: '—',
    physical: '物性',
    control: '控制参数（controlDict）',
    schemes: '离散格式（fvSchemes）',
    // run
    runFailed: '求解失败',
    runFailedHint: '下面是日志末尾。说明想怎么改（例如"把 maxCo 降到 0.05"），平台会改文件后重新求解。',
    lastTime: '算到的时间',
    runStatus: '状态',
    // viz
    vizError: '这个画图要求没能执行',
    // actions
    reviseLabel: '需要修改？用一句话说明',
    revisePlaceholder: {
      mesh: '例如：圆柱附近径向加密一倍',
      setup: '例如：入口速度改成 694.4 m/s（马赫数 2）',
      run: '例如：把 maxCo 降到 0.05 再算',
    },
    vizLabel: '还想看什么图？描述一下',
    vizPlaceholder: '描述一张图……',
    vizExamples: ['物体附近的马赫数等值线', '沿驻点线的压力分布', '全场温度云图'],
    reviseButton: '提交修改',
    requestPlotButton: '生成这张图',
    approveButton: '批准，进入下一步',
    finishButton: '完成',
    abortButton: '放弃任务',
    abortConfirm: '确定放弃这个任务？任务会被标记为失败，无法继续。',
    sending: '提交中…',
    commentRequired: '请先写下修改意见',
    commentTooLong: '修改意见不能超过 {n} 个字符',
    reviseSentToast: '修改意见已提交',
    plotSentToast: '画图要求已提交',
    approvedToast: '已批准，进入下一步',
    finishedToast: '已完成',
    abortedToast: '已放弃，任务标记为失败',
    actionFailedToast: '操作失败',
    // history
    history: '修改记录',
    noHistory: '还没有记录。',
    actions: {
      generated: '生成草稿',
      revise: '修改',
      approve: '批准',
      request: '要图',
      reject: '放弃',
      failed: '失败',
      rerun: '重新求解',
    },
    changedFiles: '改动的文件',
    showDiff: '查看改动',
    plotSpec: '画图说明',
    // earlier versions
    versions: '版本',
    latestVersion: '最新',
    olderVersionNote: '正在看较早的版本。',
    noImagesThisVersion: '这一版没有图片。',
    // failure
    failedAtLabel: '中止环节',
    failedStages: {
      starting: '启动任务',
      step_generating: '生成算例文件',
      step_meshing: '生成网格',
      mesh_review: '网格审阅',
      step_revising: '按意见修改',
      setup_review: '条件审阅',
      step_running: '求解',
      run_failed: '求解失败后的处理',
      step_visualizing: '出图',
      viz_review: '结果图审阅',
    },
  },
  en: {
    modeOption: 'Step-by-step: mesh → conditions → run → visualize',
    modeHint: 'Each step starts as a draft: you review the mesh, the boundary/initial conditions and the plots, approve to move on, or say in one sentence what to change.',
    stepLabels: { mesh: 'Mesh', setup: 'Conditions', run: 'Run', viz: 'Visualize' },
    stageLabels: {
      step_generating: 'Generating case files',
      step_meshing: 'Meshing',
      mesh_review: 'Mesh awaiting review',
      step_revising: 'Revising',
      setup_review: 'Conditions awaiting review',
      step_running: 'Solving',
      run_failed: 'Run failed',
      step_visualizing: 'Rendering plots',
      viz_review: 'Plots awaiting review',
    },
    reviewButton: 'Review',
    viewStepsButton: 'View steps',
    reviewTitle: 'Step review',
    close: 'Close',
    tabs: { mesh: 'Mesh', setup: 'Conditions', run: 'Run', viz: 'Plots', history: 'History' },
    version: 'v{n}',
    noData: 'Nothing here yet.',
    busy: {
      step_generating: 'Generating the case files from your request…',
      step_meshing: 'Building the mesh and checking its quality…',
      step_revising: 'Applying your comment…',
      step_running: 'Solver running…',
      step_visualizing: 'Rendering plots…',
    },
    waitingWorker: 'Submitted, waiting to be picked up…',
    meshQuality: 'Mesh quality (checkMesh)',
    metric: 'Metric',
    value: 'Value',
    threshold: 'checkMesh limit',
    cells: 'Cells',
    faces: 'Faces',
    points: 'Points',
    nonOrthoMax: 'Max non-orthogonality',
    nonOrthoAvg: 'Avg non-orthogonality',
    skewnessMax: 'Max skewness',
    aspectRatioMax: 'Max aspect ratio',
    verdict: 'Verdict',
    checksFailed: 'Failed checks',
    patches: 'Patches',
    patch: 'Patch',
    surface: 'Surface topology',
    meshError: 'Mesh generation failed',
    meshErrorHint: 'The end of the log is below. Describe a fix in one sentence (e.g. "halve the radial cells near the cylinder"), or abort the task.',
    images: 'Images',
    imageLoadFailed: 'Image failed to load',
    clickToEnlarge: 'Click to enlarge',
    captionWords: {},
    conditions: 'Boundary and initial conditions',
    field: 'Field',
    internalField: 'Initial (internalField)',
    notSet: '—',
    physical: 'Physical properties',
    control: 'Control (controlDict)',
    schemes: 'Schemes (fvSchemes)',
    runFailed: 'Run failed',
    runFailedHint: 'The end of the log is below. Say what to change (e.g. "lower maxCo to 0.05"); the files are edited and the solver runs again.',
    lastTime: 'Reached time',
    runStatus: 'Status',
    vizError: 'This plot request could not be carried out',
    reviseLabel: 'Something to change? Say it in one sentence',
    revisePlaceholder: {
      mesh: 'e.g. double the radial resolution near the cylinder',
      setup: 'e.g. set the inlet velocity to 694.4 m/s (Mach 2)',
      run: 'e.g. lower maxCo to 0.05 and run again',
    },
    vizLabel: 'Want another plot? Describe it',
    vizPlaceholder: 'Describe a plot…',
    vizExamples: ['Mach number isolines near the body', 'Pressure along the stagnation line', 'Temperature contour of the whole domain'],
    reviseButton: 'Revise',
    requestPlotButton: 'Make this plot',
    approveButton: 'Approve and continue',
    finishButton: 'Finish',
    abortButton: 'Abort task',
    abortConfirm: 'Abort this task? It will be marked as failed and cannot continue.',
    sending: 'Sending…',
    commentRequired: 'Please write what to change first',
    commentTooLong: 'The comment must be at most {n} characters',
    reviseSentToast: 'Revision request sent',
    plotSentToast: 'Plot request sent',
    approvedToast: 'Approved, moving to the next step',
    finishedToast: 'Finished',
    abortedToast: 'Aborted. Task marked as failed.',
    actionFailedToast: 'Action failed',
    history: 'History',
    noHistory: 'No entries yet.',
    actions: {
      generated: 'Draft generated',
      revise: 'Revised',
      approve: 'Approved',
      request: 'Plot requested',
      reject: 'Aborted',
      failed: 'Failed',
      rerun: 'Re-run',
    },
    changedFiles: 'Changed files',
    showDiff: 'Show diff',
    plotSpec: 'Plot spec',
    versions: 'Version',
    latestVersion: 'latest',
    olderVersionNote: 'You are looking at an earlier version.',
    noImagesThisVersion: 'This version has no images.',
    failedAtLabel: 'Stopped at',
    failedStages: {
      starting: 'starting the task',
      step_generating: 'generating the case files',
      step_meshing: 'meshing',
      mesh_review: 'mesh review',
      step_revising: 'applying a revision',
      setup_review: 'conditions review',
      step_running: 'solving',
      run_failed: 'handling the failed run',
      step_visualizing: 'rendering plots',
      viz_review: 'plot review',
    },
  },
};
