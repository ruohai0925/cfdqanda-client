import { useState, useEffect, useMemo, useCallback } from 'react';
import toast from 'react-hot-toast';
import FileBrowser from './components/FileBrowser';
import StepReview from './components/StepReview';
import { classApi, classBlobLoader, classStrings, joinLink } from './components/classApi';
import { stepStrings, failedStageText, stepErrorText } from './components/stepMode';

// "Class" tab. Shown only to class members and admins (MainLayout decides).
//   teacher: the class's tasks; opening one shows prompt, status, report, files, step history
//   student: which class they are in, with a leave button
//   admin:   create classes, add teachers
// All data comes from the API (cfdqanda-server/class_api.py), never from Supabase directly.

function fmtTime(iso) {
  return iso ? new Date(iso).toLocaleString() : '';
}

function studentLabel(s) {
  if (!s) return '';
  return s.display_name ? `${s.display_name} (${s.email || '—'})` : (s.email || s.user_id);
}

function modeLabel(job, t) {
  if (job.step_mode) return t.modeStep;
  return job.pipeline_mode === 'controlled' ? t.modeControlled : t.modeAuto;
}

function CopyButton({ text, t }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="class-small-btn" onClick={() => {
      navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); });
    }}>{done ? t.copied : t.copy}</button>
  );
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// --------------------------------------------------------------- job detail

function JobDetail({ classId, jobId, apiUrl, token, language, onClose }) {
  const t = classStrings[language] || classStrings.en;
  const ts = stepStrings[language] || stepStrings.en;
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [view, setView] = useState(null); // 'files' | 'steps' | {report html}
  const loadBlob = useMemo(() => classBlobLoader(apiUrl, token, classId, jobId), [apiUrl, token, classId, jobId]);

  useEffect(() => {
    let alive = true;
    classApi(apiUrl, token, `/${classId}/jobs/${jobId}`)
      .then((d) => { if (alive) setJob(d); })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [apiUrl, token, classId, jobId]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !view) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [view, onClose]);

  const rd = job?.result_data || {};
  const base = rd.storage_base_path;

  const openReport = async () => {
    try {
      const blob = await loadBlob(`${base}/${rd.workflow_report}`);
      setView({ html: await blob.text() });
    } catch (err) {
      toast.error(`${t.loadFailed}: ${err.message}`);
    }
  };
  const downloadZip = async () => {
    try {
      saveBlob(await loadBlob(rd.zip_storage_path), `task-${jobId}.zip`);
    } catch (err) {
      toast.error(`${t.loadFailed}: ${err.message}`);
    }
  };

  // StepReview expects the task row shape.
  const sim = job && {
    id: job.id, status: job.status, pipeline_mode: job.pipeline_mode,
    pipeline_stage: job.pipeline_stage, pipeline_state: job.pipeline_state, result_data: rd,
  };
  const failedAt = sim && job.step_mode ? failedStageText(sim, ts) : null;

  return (
    <>
      <div className="file-browser-modal-overlay" onClick={onClose}>
        <div className="file-browser-modal class-detail-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
          <div className="file-browser-header">
            <h3>{t.detailTitle.replace('{id}', jobId)}</h3>
            <button type="button" className="file-browser-close" onClick={onClose}>{t.close}</button>
          </div>
          <div className="class-detail-body">
            {error && <p className="class-error">{t.loadFailed}: {error}</p>}
            {!job && !error && <p className="step-muted">{t.loading}</p>}
            {job && (
              <>
                <dl className="class-detail-grid">
                  <dt>{t.student}</dt><dd>{studentLabel(job.student)}</dd>
                  <dt>{t.status}</dt>
                  <dd>
                    <span className={`status-badge status-${job.status}`}>{job.status}</span>
                    {job.deleted_by_student && <span className="class-tag">{t.deletedByStudent}</span>}
                  </dd>
                  {job.pipeline_stage && (<><dt>{t.stage}</dt><dd className="mono">{ts.stageLabels[job.pipeline_stage] || job.pipeline_stage}</dd></>)}
                  <dt>{t.colMode}</dt><dd>{modeLabel(job, t)}</dd>
                  <dt>{t.created}</dt><dd>{fmtTime(job.created_at)}</dd>
                  {(job.model?.provider || job.model?.version) && (
                    <><dt>{t.model}</dt><dd className="mono">{[job.model.provider, job.model.version].filter(Boolean).join(' / ')}</dd></>
                  )}
                  {job.user_rating && (
                    <><dt>{t.rating}</dt><dd>{job.user_rating}{job.user_comment ? ` · ${job.user_comment}` : ''}</dd></>
                  )}
                </dl>
                <h4 className="class-subhead">{t.prompt}</h4>
                <pre className="class-prompt">{job.prompt}</pre>
                {job.error && (
                  <div className="class-error-box">
                    <strong>{t.error}:</strong> {job.step_mode ? stepErrorText(job.error) : job.error}
                    {failedAt && <div><strong>{ts.failedAtLabel}:</strong> {failedAt}</div>}
                  </div>
                )}
                <div className="class-detail-actions">
                  {job.step_mode && job.pipeline_state?.steps && (
                    <button type="button" className="step-review-btn" onClick={() => setView('steps')}>{t.stepHistory}</button>
                  )}
                  {rd.workflow_report && base && (
                    <button type="button" className="browse-files-button" onClick={openReport}>{t.viewReport}</button>
                  )}
                  {rd.file_tree && base && (
                    <button type="button" className="browse-files-button" onClick={() => setView('files')}>{t.browseFiles}</button>
                  )}
                  {rd.zip_storage_path && (
                    <button type="button" className="browse-files-button" onClick={downloadZip}>{t.downloadZip}</button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {view === 'files' && (
        <FileBrowser jobId={jobId} accessToken={token} fileTree={rd.file_tree} storageBasePath={base}
          language={language} apiUrl={apiUrl} pipelineMode={job.pipeline_mode} pipelineStage={job.pipeline_stage}
          readOnly loadBlob={loadBlob} onClose={() => setView(null)} />
      )}
      {view === 'steps' && (
        <StepReview sim={sim} language={language} apiUrl={apiUrl} accessToken={token}
          readOnly loadBlob={loadBlob} onClose={() => setView(null)} />
      )}
      {view?.html !== undefined && (
        <div className="file-browser-modal-overlay" onClick={() => setView(null)}>
          <div className="file-browser-modal" onClick={(e) => e.stopPropagation()}>
            <div className="file-browser-header">
              <h3>{t.reportTitle} · #{jobId}</h3>
              <button type="button" className="file-browser-close" onClick={() => setView(null)}>×</button>
            </div>
            <iframe title={t.reportTitle} sandbox="" srcDoc={view.html}
              style={{ flex: 1, width: '100%', minHeight: '70vh', border: 'none', background: '#fff' }} />
          </div>
        </div>
      )}
    </>
  );
}

// --------------------------------------------------------------- teacher

function TeacherPanel({ cls, apiUrl, token, language }) {
  const t = classStrings[language] || classStrings.en;
  const [jobs, setJobs] = useState(null);
  const [members, setMembers] = useState([]);
  const [error, setError] = useState(null);
  const [studentFilter, setStudentFilter] = useState('');
  const [openJob, setOpenJob] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [j, m] = await Promise.all([
        classApi(apiUrl, token, `/${cls.class_id}/jobs`),
        classApi(apiUrl, token, `/${cls.class_id}/members`),
      ]);
      setJobs(j.jobs || []);
      setMembers((m.members || []).filter((x) => x.role === 'student'));
    } catch (err) {
      setError(err.message);
    }
  }, [apiUrl, token, cls.class_id]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60 * 1000);
    return () => clearInterval(timer);
  }, [load]);

  const shown = (jobs || []).filter((j) => !studentFilter || j.student?.user_id === studentFilter);

  return (
    <section className="class-panel">
      <div className="class-panel-head">
        <h3>{cls.name} · {t.teacherTitle}</h3>
        <button type="button" className="class-small-btn" onClick={load}>{t.refresh}</button>
      </div>
      {cls.join_code && (
        <div className="class-code-row">
          <span>{t.joinCode}: <code className="class-code">{cls.join_code}</code></span>
          <span className="class-link">{t.joinLinkLabel}: <code>{joinLink(cls.join_code)}</code></span>
          <CopyButton text={joinLink(cls.join_code)} t={t} />
        </div>
      )}
      <div className="class-filter-row">
        <span className="step-muted">{t.members}: {members.filter((m) => !m.left_at).length}</span>
        <select className="class-select" value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)}>
          <option value="">{t.allStudents}</option>
          {members.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {studentLabel(m)}{m.left_at ? ` · ${t.leftClass}` : ''}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="class-error">{t.loadFailed}: {error}</p>}
      {jobs === null && !error && <p className="step-muted">{t.loading}</p>}
      {jobs && shown.length === 0 && <p className="step-muted">{t.noJobs}</p>}
      {shown.length > 0 && (
        <div className="class-table-wrap">
          <table className="class-table">
            <thead>
              <tr>
                <th>{t.colTask}</th><th>{t.colStudent}</th><th>{t.colStatus}</th>
                <th>{t.colMode}</th><th>{t.colCreated}</th><th>{t.colPrompt}</th><th />
              </tr>
            </thead>
            <tbody>
              {shown.map((j) => (
                <tr key={j.id} className="class-row" onClick={() => setOpenJob(j.id)}>
                  <td className="mono">#{j.id}</td>
                  <td>{studentLabel(j.student)}{j.student?.left ? <span className="class-tag">{t.leftClass}</span> : null}</td>
                  <td>
                    <span className={`status-badge status-${j.status}`}>{j.status}</span>
                    {j.deleted_by_student && <span className="class-tag">{t.deletedByStudent}</span>}
                  </td>
                  <td>{modeLabel(j, t)}</td>
                  <td className="class-nowrap">{fmtTime(j.created_at)}</td>
                  <td className="class-prompt-cell" title={j.prompt}>{j.prompt}</td>
                  <td><button type="button" className="class-small-btn">{t.open}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {openJob !== null && (
        <JobDetail classId={cls.class_id} jobId={openJob} apiUrl={apiUrl} token={token}
          language={language} onClose={() => setOpenJob(null)} />
      )}
    </section>
  );
}

// --------------------------------------------------------------- student

function StudentPanel({ cls, apiUrl, token, language, onChanged }) {
  const t = classStrings[language] || classStrings.en;
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    if (!window.confirm(t.leaveConfirm)) return;
    setBusy(true);
    try {
      await classApi(apiUrl, token, `/${cls.class_id}/leave`, { method: 'POST' });
      toast.success(t.leftToast);
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="class-panel">
      <p><strong>{t.studentIn.replace('{name}', cls.name)}</strong></p>
      <p className="step-muted">{t.studentNote}</p>
      <button type="button" className="button-block button-outline class-leave-btn" onClick={leave} disabled={busy}>
        {t.leaveButton}
      </button>
    </section>
  );
}

// --------------------------------------------------------------- admin

function AdminPanel({ classes, apiUrl, token, language, onChanged }) {
  const t = classStrings[language] || classStrings.en;
  const [name, setName] = useState('');
  const [teacher, setTeacher] = useState({ classId: '', email: '' });
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); onChanged(); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const create = (e) => {
    e.preventDefault();
    run(async () => {
      const res = await classApi(apiUrl, token, '', { method: 'POST', body: { name } });
      toast.success(t.createdToast.replace('{code}', res.join_code));
      setName('');
    });
  };
  const addTeacher = (e) => {
    e.preventDefault();
    run(async () => {
      await classApi(apiUrl, token, `/${teacher.classId}/teachers`, { method: 'POST', body: { email: teacher.email } });
      toast.success(t.teacherAddedToast);
      setTeacher({ classId: teacher.classId, email: '' });
    });
  };

  return (
    <section className="class-panel class-admin">
      <h3>{t.adminTitle}</h3>
      {classes.length === 0 ? <p className="step-muted">{t.noClasses}</p> : (
        <ul className="class-admin-list">
          {classes.map((c) => (
            <li key={c.class_id}>
              <span className="mono">#{c.class_id}</span> {c.name} · <code className="class-code">{c.join_code}</code>
              {c.archived && <span className="class-tag">{t.archived}</span>}
            </li>
          ))}
        </ul>
      )}
      <form className="class-inline-form" onSubmit={create}>
        <input className="inputField" value={name} maxLength={120} placeholder={t.newClassName}
          onChange={(e) => setName(e.target.value)} disabled={busy} />
        <button type="submit" className="button-block" disabled={busy || !name.trim()}>{t.createClass}</button>
      </form>
      {classes.length > 0 && (
        <form className="class-inline-form" onSubmit={addTeacher}>
          <select className="class-select" value={teacher.classId}
            onChange={(e) => setTeacher({ ...teacher, classId: e.target.value })} disabled={busy}>
            <option value="">—</option>
            {classes.map((c) => <option key={c.class_id} value={c.class_id}>#{c.class_id} {c.name}</option>)}
          </select>
          <input className="inputField" type="email" value={teacher.email} placeholder={t.teacherEmail}
            onChange={(e) => setTeacher({ ...teacher, email: e.target.value })} disabled={busy} />
          <button type="submit" className="button-block" disabled={busy || !teacher.classId || !teacher.email.trim()}>
            {t.addTeacher}
          </button>
        </form>
      )}
    </section>
  );
}

export default function ClassView({ classInfo, apiUrl, token, language, onChanged }) {
  const memberships = classInfo?.classes || [];
  return (
    <div className="class-view">
      {memberships.filter((c) => c.role === 'teacher').map((c) => (
        <TeacherPanel key={c.class_id} cls={c} apiUrl={apiUrl} token={token} language={language} />
      ))}
      {memberships.filter((c) => c.role === 'student').map((c) => (
        <StudentPanel key={c.class_id} cls={c} apiUrl={apiUrl} token={token} language={language} onChanged={onChanged} />
      ))}
      {classInfo?.is_admin && (
        <AdminPanel classes={classInfo.all_classes || []} apiUrl={apiUrl} token={token} language={language} onChanged={onChanged} />
      )}
    </div>
  );
}
