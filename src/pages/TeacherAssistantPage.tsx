import { useEffect, useState, type FormEvent } from 'react';
import { BookOpenCheck, CalendarClock, Check, Copy, Eye, EyeOff, FileText, ListChecks, Megaphone, Sparkles } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { LectureNotesResult, QuizGenerationResult, ScheduleUpdateItem } from '../types';

export function TeacherAssistantPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'notes' | 'quiz' | 'schedule'>('notes');

  // Lecture Notes state
  const [notesSubject, setNotesSubject] = useState('Data Structures & Algorithms');
  const [notesTopic, setNotesTopic] = useState('Balanced Binary Search Trees & AVL Rotations');
  const [notesLevel, setNotesLevel] = useState('Undergraduate 3rd Year');
  const [notesDuration, setNotesDuration] = useState(50);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesResult, setNotesResult] = useState<LectureNotesResult | null>(null);
  const [copiedNotes, setCopiedNotes] = useState(false);

  // Quiz state
  const [quizSubject, setQuizSubject] = useState('Database Management Systems');
  const [quizTopic, setQuizTopic] = useState('B+ Trees, Indexing, and ACID Transactions');
  const [quizDifficulty, setQuizDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [quizCount, setQuizCount] = useState(5);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizResult, setQuizResult] = useState<QuizGenerationResult | null>(null);
  const [showAnswers, setShowAnswers] = useState(true);
  const [copiedQuiz, setCopiedQuiz] = useState(false);

  // Schedule & Announcement state
  const [scheduleUpdates, setScheduleUpdates] = useState<ScheduleUpdateItem[]>([]);
  const [courseCode, setCourseCode] = useState('CS-301');
  const [courseName, setCourseName] = useState('Data Structures & Algorithms');
  const [schDepartment, setSchDepartment] = useState('Computer Science & Engineering');
  const [changeType, setChangeType] = useState<'Cancelled' | 'Rescheduled' | 'Room Changed'>('Cancelled');
  const [originalSlot, setOriginalSlot] = useState('Today · 10:00 AM');
  const [updatedSlot, setUpdatedSlot] = useState('Tomorrow · 02:00 PM');
  const [room, setRoom] = useState('Turing Block · Room T-202');
  const [reason, setReason] = useState('');

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeDept, setNoticeDept] = useState('All Departments');
  const [noticeContent, setNoticeContent] = useState('');

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const canAct = (user?.role === 'teacher' || user?.role === 'admin') && user?.verificationStatus === 'verified';

  const loadSchedule = async () => {
    try {
      const res = await api.get<{ scheduleUpdates: ScheduleUpdateItem[] }>('/teacher/schedule-updates');
      setScheduleUpdates(res.data.scheduleUpdates);
    } catch {
      // Ignore initial load issues
    }
  };

  useEffect(() => {
    void loadSchedule();
    const sock = getSocket();
    if (sock) {
      const refresh = () => void loadSchedule();
      sock.on('schedule:updated', refresh);
      return () => {
        sock.off('schedule:updated', refresh);
      };
    }
  }, []);

  const handleGenerateNotes = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setNotesLoading(true);
    try {
      const res = await api.post<{ notes: LectureNotesResult }>('/teacher/lecture-notes', {
        subject: notesSubject,
        topic: notesTopic,
        level: notesLevel,
        durationMinutes: notesDuration,
      });
      setNotesResult(res.data.notes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setNotesLoading(false);
    }
  };

  const handleGenerateQuiz = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setQuizLoading(true);
    try {
      const res = await api.post<{ quiz: QuizGenerationResult }>('/teacher/quiz', {
        subject: quizSubject,
        topic: quizTopic,
        difficulty: quizDifficulty,
        questionCount: quizCount,
      });
      setQuizResult(res.data.quiz);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setQuizLoading(false);
    }
  };

  const handlePostSchedule = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/teacher/schedule-updates', {
        courseCode,
        courseName,
        department: schDepartment,
        changeType,
        originalSlot,
        updatedSlot: changeType === 'Cancelled' ? 'Class Cancelled' : updatedSlot,
        room,
        reason,
      });
      setReason('');
      setFeedback('Class schedule update published and students notified.');
      await loadSchedule();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handlePostNotice = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/hub/announcements', {
        title: noticeTitle,
        department: noticeDept,
        content: noticeContent,
      });
      setNoticeTitle('');
      setNoticeContent('');
      setFeedback('Important notice sent to student Notice Board.');
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const copyNotes = async () => {
    if (!notesResult) return;
    const text = [
      notesResult.title,
      '',
      'Learning Objectives:',
      ...notesResult.learningObjectives.map((o) => `- ${o}`),
      '',
      ...notesResult.sections.flatMap((s) => [s.heading, ...s.keyPoints.map((k) => `  • ${k}`), `  Example: ${s.example}`, '']),
      `Summary: ${notesResult.summary}`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopiedNotes(true);
    setTimeout(() => setCopiedNotes(false), 2000);
  };

  const copyQuiz = async () => {
    if (!quizResult) return;
    const text = [
      quizResult.title,
      '',
      ...quizResult.questions.flatMap((q, i) => [
        `${i + 1}. ${q.question}`,
        ...q.options.map((opt, idx) => `   ${String.fromCharCode(65 + idx)}) ${opt}`),
        `   Answer: ${String.fromCharCode(65 + q.correctIndex)} — ${q.explanation}`,
        '',
      ]),
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopiedQuiz(true);
    setTimeout(() => setCopiedQuiz(false), 2000);
  };

  return (
    <AppLayout title="AI Teacher Studio">
      <div className="space-y-6">
        {!canAct && (
          <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
            Verified faculty or administrator credentials are required to run AI generation and broadcast class updates.
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          {[
            { id: 'notes' as const, label: 'AI Lecture Notes', icon: FileText },
            { id: 'quiz' as const, label: 'AI Quiz Generator', icon: ListChecks },
            { id: 'schedule' as const, label: 'Notices & Schedule Changes', icon: CalendarClock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setError('');
                  setFeedback('');
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-cyan-600'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {feedback && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{feedback}</p>}
        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        {/* Tab 1: Lecture Notes */}
        {activeTab === 'notes' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleGenerateNotes}
              className="lg:col-span-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
            >
              <div>
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-600" />
                  <span>Generate Lecture Notes</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Produce structured objectives, key talking points, and classroom examples in seconds.
                </p>
              </div>
              <input
                required
                placeholder="Subject (e.g. Operating Systems)"
                value={notesSubject}
                onChange={(e) => setNotesSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                required
                placeholder="Lecture Topic"
                value={notesTopic}
                onChange={(e) => setNotesTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Level"
                  value={notesLevel}
                  onChange={(e) => setNotesLevel(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <input
                  type="number"
                  min={15}
                  max={180}
                  value={notesDuration}
                  onChange={(e) => setNotesDuration(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={notesLoading || !canAct}
                className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {notesLoading ? 'Drafting Notes...' : 'Generate Lecture Notes'}
              </button>
            </form>

            <div className="lg:col-span-8">
              {!notesResult ? (
                <div className="p-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                  <BookOpenCheck className="w-7 h-7 text-cyan-600 mx-auto" />
                  <p className="font-display font-semibold text-sm">Ready to structure your next lecture</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Enter your subject, topic, and class duration to generate an outline with classroom examples.
                  </p>
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <p className="text-xs font-mono text-cyan-700 dark:text-cyan-400">
                        {notesResult.aiPowered ? 'Gemini AI Draft' : 'Structured Outline'}
                      </p>
                      <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white mt-0.5">
                        {notesResult.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyNotes()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {copiedNotes ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedNotes ? 'Copied' : 'Copy Notes'}</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Learning Objectives</h4>
                    <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
                      {notesResult.learningObjectives.map((obj, idx) => (
                        <li key={idx}>{obj}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-4">
                    {notesResult.sections.map((sec, idx) => (
                      <div key={idx} className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                        <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">{sec.heading}</h4>
                        <ul className="list-disc pl-5 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                          {sec.keyPoints.map((pt, pIdx) => (
                            <li key={pIdx}>{pt}</li>
                          ))}
                        </ul>
                        <p className="text-xs text-cyan-800 dark:text-cyan-300 pt-1">
                          <span className="font-semibold">Classroom Example:</span> {sec.example}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 rounded-lg bg-slate-100 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-semibold">Wrap-up Summary:</span> {notesResult.summary}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Quiz Generator */}
        {activeTab === 'quiz' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleGenerateQuiz}
              className="lg:col-span-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
            >
              <div>
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-violet-600" />
                  <span>AI Quiz Creator</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Build multiple-choice assessment questions with verified answer keys and explanations.
                </p>
              </div>
              <input
                required
                placeholder="Subject"
                value={quizSubject}
                onChange={(e) => setQuizSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                required
                placeholder="Topic"
                value={quizTopic}
                onChange={(e) => setQuizTopic(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={quizDifficulty}
                  onChange={(e) => setQuizDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={quizCount}
                  onChange={(e) => setQuizCount(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono tabular-nums"
                />
              </div>
              <button
                type="submit"
                disabled={quizLoading || !canAct}
                className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-sm font-semibold disabled:opacity-60"
              >
                {quizLoading ? 'Generating Quiz...' : 'Create Quiz Questions'}
              </button>
            </form>

            <div className="lg:col-span-8">
              {!quizResult ? (
                <div className="p-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
                  <ListChecks className="w-7 h-7 text-violet-600 mx-auto" />
                  <p className="font-display font-semibold text-sm">Create ready-to-share class quizzes</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Configure difficulty and question count on the left to generate MCQs with answer explanations.
                  </p>
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <p className="text-xs font-mono text-violet-700 dark:text-violet-400">
                        {quizResult.questions.length} Questions · {quizResult.aiPowered ? 'Gemini AI' : 'Template'}
                      </p>
                      <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white mt-0.5">
                        {quizResult.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAnswers((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        {showAnswers ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{showAnswers ? 'Hide Answers' : 'Show Answers'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyQuiz()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        {copiedQuiz ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedQuiz ? 'Copied' : 'Copy Quiz'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {quizResult.questions.map((q, idx) => (
                      <div key={idx} className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <p className="font-semibold text-sm text-slate-900 dark:text-white">
                          <span className="font-mono text-slate-500 mr-2">Q{idx + 1}.</span>
                          {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = showAnswers && optIdx === q.correctIndex;
                            return (
                              <div
                                key={optIdx}
                                className={`px-3 py-2 rounded-lg text-xs border ${
                                  isCorrect
                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 font-semibold'
                                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <span className="font-mono mr-1.5">{String.fromCharCode(65 + optIdx)}.</span>
                                {opt}
                              </div>
                            );
                          })}
                        </div>
                        {showAnswers && q.explanation && (
                          <p className="text-xs text-slate-500 pt-1">Explanation: {q.explanation}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Announcements & Class Schedule Changes */}
        {activeTab === 'schedule' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Schedule Update Composer */}
            <form
              onSubmit={handlePostSchedule}
              className="lg:col-span-6 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
            >
              <div>
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-amber-600" />
                  <span>Class Cancellation or Schedule Change</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Notify all students immediately on the Notice Board when a class is cancelled, moved, or rescheduled.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Course Code (e.g. CS-301)"
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <select
                  value={changeType}
                  onChange={(e) => setChangeType(e.target.value as 'Cancelled' | 'Rescheduled' | 'Room Changed')}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  <option value="Cancelled">Class Cancelled</option>
                  <option value="Rescheduled">Rescheduled</option>
                  <option value="Room Changed">Room Changed</option>
                </select>
              </div>
              <input
                required
                placeholder="Course Name"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Original Slot (e.g. Today 10:00 AM)"
                  value={originalSlot}
                  onChange={(e) => setOriginalSlot(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                {changeType !== 'Cancelled' ? (
                  <input
                    required
                    placeholder="New Slot (e.g. Tomorrow 02:00 PM)"
                    value={updatedSlot}
                    onChange={(e) => setUpdatedSlot(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                ) : (
                  <input
                    disabled
                    value="Class Cancelled"
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-xs text-slate-500"
                  />
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Room / Venue"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <select
                  value={schDepartment}
                  onChange={(e) => setSchDepartment(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option>Computer Science & Engineering</option>
                  <option>Electronics & Communication</option>
                  <option>Mechanical Engineering</option>
                  <option>Management & Innovation</option>
                  <option>All Departments</option>
                </select>
              </div>
              <textarea
                required
                rows={2}
                placeholder="Reason or instructions for students..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="submit"
                disabled={!canAct}
                className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                Broadcast Schedule Update
              </button>
            </form>

            {/* Important Notice Composer */}
            <form
              onSubmit={handlePostNotice}
              className="lg:col-span-6 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
            >
              <div>
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-cyan-600" />
                  <span>Send Student Announcement</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Publish exam guidelines, lab deadlines, or syllabus updates to the college Notice Board.
                </p>
              </div>
              <input
                required
                placeholder="Notice Headline"
                value={noticeTitle}
                onChange={(e) => setNoticeTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <select
                value={noticeDept}
                onChange={(e) => setNoticeDept(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option>All Departments</option>
                <option>Computer Science & Engineering</option>
                <option>Electronics & Communication</option>
                <option>Mechanical Engineering</option>
                <option>Management & Innovation</option>
              </select>
              <textarea
                required
                rows={4}
                placeholder="Write announcement details (Gemini summarizes key dates & action items)..."
                value={noticeContent}
                onChange={(e) => setNoticeContent(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button
                type="submit"
                disabled={!canAct}
                className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-sm font-semibold disabled:opacity-60"
              >
                Publish Student Notice
              </button>
            </form>

            {/* Recent Schedule Feed */}
            <div className="lg:col-span-12 space-y-3">
              <h3 className="font-display font-bold text-base">Recent Class Schedule Changes</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {scheduleUpdates.map((sch) => (
                  <div key={sch.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-500">
                        {sch.courseCode} · {sch.department}
                      </span>
                      <span className={sch.changeType === 'Cancelled' ? 'font-semibold text-red-600' : 'font-semibold text-amber-600'}>
                        {sch.changeType}
                      </span>
                    </div>
                    <h4 className="font-semibold text-sm text-slate-900 dark:text-white">{sch.courseName}</h4>
                    <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      {sch.originalSlot} → {sch.updatedSlot} · {sch.room}
                    </p>
                    <p className="text-xs text-slate-500">{sch.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
