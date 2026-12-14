// Classes / teacher view: API helpers and UI strings.
// Server: cfdqanda-server/class_api.py. Everything class-related goes through
// the API (the browser cannot read other users' tasks or files directly).

export async function classApi(apiUrl, token, path, { method = 'GET', body } = {}) {
  const res = await fetch(`${apiUrl}/api/v1/classes${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let detail = null;
    try { detail = (await res.json()).detail; } catch { /* non-JSON error body */ }
    const err = new Error(typeof detail === 'string' ? detail : `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// (storagePath) => Promise<Blob> for one file of a class task, via a short-lived signed URL.
export function classBlobLoader(apiUrl, token, classId, jobId) {
  return async (storagePath) => {
    const q = encodeURIComponent(storagePath);
    const { url } = await classApi(apiUrl, token, `/${classId}/jobs/${jobId}/file-url?path=${q}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.blob();
  };
}

// Link a teacher shares with students; MainLayout opens the join dialog from it.
export function joinLink(code) {
  return `${window.location.origin}/?join_class=${encodeURIComponent(code)}`;
}

export const classStrings = {
  zh: {
    tab: '班级',
    // join dialog
    joinTitle: '加入班级',
    codeLabel: '班级加入码',
    codePlaceholder: '例如 ABCD2345',
    consentText: '加入后，本班教师可以看到你在本班提交的全部任务：需求描述、运行状态、报告、文件，以及分步模式下每一步的修改记录和图片。提交任务时可以勾选"作为个人任务提交"，个人任务教师看不到。加入之前提交的任务不会出现在班级里。',
    consentCheckbox: '我已了解：教师可以看到我在本班提交的全部任务。',
    joinButton: '加入',
    joining: '加入中…',
    cancel: '取消',
    joinedToast: '已加入班级：{name}',
    alreadyMemberToast: '你已经在这个班级里了',
    joinFailed: '加入失败',
    // student panel
    studentIn: '你在班级「{name}」中。',
    studentNote: '你在本班提交的任务（个人任务除外）教师都能看到。',
    leaveButton: '退出班级',
    leaveConfirm: '确定退出这个班级？退出后新任务不再进入班级；已经在班级里提交的任务教师仍然可以看到。',
    leftToast: '已退出班级',
    // submit form
    submitVisible: '这个任务会对班级「{name}」的教师可见。',
    submitPersonal: '这个任务是个人任务，教师看不到。',
    personalCheckbox: '作为个人任务提交（教师看不到）',
    classBadge: '班级任务',
    classBadgeTitle: '本班教师可以看到这个任务',
    // teacher view
    teacherTitle: '班级任务',
    joinCode: '加入码',
    joinLinkLabel: '学生加入链接',
    copy: '复制',
    copied: '已复制',
    members: '学生',
    refresh: '刷新',
    allStudents: '全部学生',
    noJobs: '还没有学生提交任务。',
    loading: '加载中…',
    loadFailed: '加载失败',
    colTask: '任务',
    colStudent: '学生',
    colStatus: '状态',
    colMode: '模式',
    colCreated: '提交时间',
    colPrompt: '需求',
    modeAuto: '自动',
    modeControlled: '受控',
    modeStep: '分步',
    deletedByStudent: '学生已删除',
    leftClass: '已退出',
    open: '查看',
    // job detail
    detailTitle: '任务 #{id}',
    student: '学生',
    status: '状态',
    stage: '阶段',
    created: '提交时间',
    model: '模型',
    prompt: '需求',
    error: '失败原因',
    rating: '学生评价',
    viewReport: '查看报告',
    browseFiles: '浏览文件',
    downloadZip: '下载全部文件',
    stepHistory: '分步记录与图片',
    reportTitle: '报告',
    close: '关闭',
    // admin
    adminTitle: '管理（仅管理员）',
    newClassName: '新班级名称',
    createClass: '创建班级',
    createdToast: '班级已创建，加入码 {code}',
    teacherEmail: '教师账号邮箱',
    addTeacher: '设为教师',
    teacherAddedToast: '已设为教师',
    archived: '已归档',
    noClasses: '还没有班级。',
  },
  en: {
    tab: 'Class',
    joinTitle: 'Join a class',
    codeLabel: 'Class code',
    codePlaceholder: 'e.g. ABCD2345',
    consentText: 'After you join, the class teacher can see every task you submit in this class: the request, its status, the report, the files, and every revision and image in step-by-step mode. When submitting, you can tick "Submit as a personal task"; the teacher cannot see personal tasks. Tasks you submitted before joining are not shared with the class.',
    consentCheckbox: 'I understand that the teacher can see all tasks I submit in this class.',
    joinButton: 'Join',
    joining: 'Joining…',
    cancel: 'Cancel',
    joinedToast: 'Joined class: {name}',
    alreadyMemberToast: 'You are already in this class',
    joinFailed: 'Could not join',
    studentIn: 'You are in the class “{name}”.',
    studentNote: 'The teacher can see every task you submit in this class, except personal tasks.',
    leaveButton: 'Leave class',
    leaveConfirm: 'Leave this class? New tasks will no longer go to the class; tasks you already submitted in the class stay visible to the teacher.',
    leftToast: 'You left the class',
    submitVisible: 'This task will be visible to the teacher of the class “{name}”.',
    submitPersonal: 'This is a personal task; the teacher cannot see it.',
    personalCheckbox: 'Submit as a personal task (not visible to the teacher)',
    classBadge: 'Class task',
    classBadgeTitle: 'Your class teacher can see this task',
    teacherTitle: 'Class tasks',
    joinCode: 'Join code',
    joinLinkLabel: 'Student join link',
    copy: 'Copy',
    copied: 'Copied',
    members: 'Students',
    refresh: 'Refresh',
    allStudents: 'All students',
    noJobs: 'No student has submitted a task yet.',
    loading: 'Loading…',
    loadFailed: 'Loading failed',
    colTask: 'Task',
    colStudent: 'Student',
    colStatus: 'Status',
    colMode: 'Mode',
    colCreated: 'Submitted',
    colPrompt: 'Request',
    modeAuto: 'Auto',
    modeControlled: 'Controlled',
    modeStep: 'Step-by-step',
    deletedByStudent: 'deleted by student',
    leftClass: 'left',
    open: 'Open',
    detailTitle: 'Task #{id}',
    student: 'Student',
    status: 'Status',
    stage: 'Stage',
    created: 'Submitted',
    model: 'Model',
    prompt: 'Request',
    error: 'Failure reason',
    rating: 'Student rating',
    viewReport: 'View report',
    browseFiles: 'Browse files',
    downloadZip: 'Download all files',
    stepHistory: 'Steps, history and images',
    reportTitle: 'Report',
    close: 'Close',
    adminTitle: 'Admin',
    newClassName: 'New class name',
    createClass: 'Create class',
    createdToast: 'Class created, join code {code}',
    teacherEmail: 'Teacher account email',
    addTeacher: 'Make teacher',
    teacherAddedToast: 'Teacher added',
    archived: 'archived',
    noClasses: 'No classes yet.',
  },
};
