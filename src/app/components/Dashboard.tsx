import { useState, useEffect, useCallback } from 'react';
import { API_BASE, apiHeaders } from '@/lib/api';
import { sendAiChat, processPdfWithAi, fetchChatHistory } from '@/lib/aiChat';
import { Quiz } from './Quiz';
import { MockExam } from './MockExam';
import {
  Home, BookOpen, FileText, Calculator, Users, LogOut,
  TrendingUp, Target, Award, Clock, ChevronRight, BarChart3,
  Plus, Trash2, Edit2, Upload, X, MessageCircle, Send,
  Minimize2, Menu, Search, MapPin, Star, GraduationCap,
  DollarSign, Loader2, ArrowLeft,
} from 'lucide-react';

// ─── API helpers ──────────────────────────────────────────────────────────────

const BASE = API_BASE;

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface Subject {
  id: string;
  name: string;
  progress: number;
  color: string;
}

interface Progress {
  overallProgress: number;
  quizzesCompleted: number;
  avgScore: number;
  studyHours: number;
  recentActivity: Array<{
    id: string;
    type: 'quiz' | 'exam' | 'study';
    subjectName?: string;
    examName?: string;
    hours?: number;
    score?: number;
    timestamp: string;
  }>;
}

interface DashboardProps {
  user: { id: string; name: string; email: string; examType: string };
  token: string;
  onLogout: () => void;
}

// ─── Color options (hex) ──────────────────────────────────────────────────────

const STAT_CARDS = [
  { icon: TrendingUp, iconClass: 'text-orange-400', bgClass: 'bg-orange-500/20', label: 'Overall Progress', sub: '+progress' },
  { icon: Target, iconClass: 'text-emerald-400', bgClass: 'bg-emerald-500/20', label: 'Quizzes Completed', sub: 'total' },
  { icon: Award, iconClass: 'text-amber-400', bgClass: 'bg-amber-500/20', label: 'Average Score', sub: 'avg' },
  { icon: Clock, iconClass: 'text-violet-400', bgClass: 'bg-violet-500/20', label: 'Study Hours', sub: 'hrs' },
] as const;

const COLOR_OPTIONS = [
  { name: 'Orange', value: '#f97316' },
  { name: 'Green',  value: '#22c55e' },
  { name: 'Blue',   value: '#3b82f6' },
  { name: 'Purple', value: '#8b5cf6' },
  { name: 'Red',    value: '#ef4444' },
  { name: 'Yellow', value: '#eab308' },
  { name: 'Pink',   value: '#ec4899' },
  { name: 'Teal',   value: '#14b8a6' },
];

// ─── Static review center data ────────────────────────────────────────────────

const REVIEW_CENTERS = [
  { id: 1, name: 'ACE Review Center', courses: ['Civil Engineering', 'Electrical Engineering', 'Mechanical Engineering'], passingRate: 92, students: 2500, rating: 4.8, location: 'Manila', description: 'Premier review center with 20+ years of excellence', price: '₱15,000 - ₱25,000' },
  { id: 2, name: 'Excel Review Center', courses: ['Nursing', 'Accountancy', 'Teacher (LET)'], passingRate: 88, students: 3200, rating: 4.7, location: 'Quezon City', description: 'Comprehensive board exam preparation programs', price: '₱12,000 - ₱20,000' },
  { id: 3, name: 'Review Innovations', courses: ['Architecture', 'Civil Engineering', 'Mechanical Engineering'], passingRate: 90, students: 1800, rating: 4.9, location: 'Makati', description: 'Innovative teaching methods for better retention', price: '₱18,000 - ₱28,000' },
  { id: 4, name: 'CPAR Review Center', courses: ['Civil Engineering', 'Electrical Engineering'], passingRate: 85, students: 2100, rating: 4.6, location: 'Cebu', description: 'Trusted by thousands of board exam passers', price: '₱10,000 - ₱18,000' },
  { id: 5, name: 'Philippine Review Center', courses: ['Nursing', 'Physical Therapy', 'Medical Technology'], passingRate: 91, students: 4000, rating: 4.8, location: 'Manila', description: 'Medical board exam specialists', price: '₱20,000 - ₱35,000' },
  { id: 6, name: 'Engineering Review Center', courses: ['All Engineering Courses'], passingRate: 87, students: 2800, rating: 4.7, location: 'Davao', description: 'Focused on engineering board exams', price: '₱14,000 - ₱22,000' },
];

// ─── Component ────────────────────────────────────────────────────────────────

export function Dashboard({ user, token, onLogout }: DashboardProps) {
  // ── Core state ──────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('dashboard');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [progress, setProgress] = useState<Progress>({
    overallProgress: 0, quizzesCompleted: 0, avgScore: 0,
    studyHours: 0, recentActivity: [],
  });
  const [loading, setLoading] = useState(true);

  // ── Subject management ──────────────────────────────────────────────────────
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState('#f97316');
  const [editingSubject, setEditingSubject] = useState<string | null>(null);
  const [savingSubject, setSavingSubject] = useState(false);

  // ── PDF / AI ─────────────────────────────────────────────────────────────────
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [generateOptions, setGenerateOptions] = useState({ practice: true, mockExams: true, formulas: true });

  // ── Chat ────────────────────────────────────────────────────────────────────
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'ai'; content: string }>>([
    { role: 'ai', content: "Hi! I'm your AI study assistant. I can help you with exam preparation, explain concepts, or answer questions about your subjects. How can I help you today?" },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  // ── UI ───────────────────────────────────────────────────────────────────────
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExamType, setSelectedExamType] = useState('all');
  const [currentQuizSubject, setCurrentQuizSubject] = useState<{ id: string; name: string } | null>(null);
  const [currentExam, setCurrentExam] = useState<{ name: string; subjectName?: string } | null>(null);

  // ── Derived ──────────────────────────────────────────────────────────────────
  const initials = user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  const firstName = user.name.split(' ')[0];

  const filteredReviewCenters = REVIEW_CENTERS.filter((c) => {
    const q = searchQuery.toLowerCase();
    const matchSearch = !q || c.name.toLowerCase().includes(q) || c.location.toLowerCase().includes(q) || c.courses.some((x) => x.toLowerCase().includes(q));
    const matchType = selectedExamType === 'all' || c.courses.some((x) => x.toLowerCase().includes(selectedExamType.toLowerCase()));
    return matchSearch && matchType;
  });

  // weakest subject for recommendations
  const weakestSubject = subjects.length
    ? subjects.reduce((a, b) => (a.progress <= b.progress ? a : b))
    : null;

  // ── Fetch data ───────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const hdrs = apiHeaders(token);
      const [subjectsRes, progressRes] = await Promise.all([
        fetch(`${BASE}/subjects`, { headers: hdrs }),
        fetch(`${BASE}/progress`, { headers: hdrs }),
      ]);

      if (subjectsRes.status === 401 || progressRes.status === 401) {
        onLogout();
        return;
      }

      const [subjectsData, progressData] = await Promise.all([
        subjectsRes.json(),
        progressRes.json(),
      ]);

      if (subjectsData.subjects) setSubjects(subjectsData.subjects);
      if (progressData.progress) setProgress(progressData.progress);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    fetchChatHistory(token).then((msgs) => {
      if (msgs.length > 0) setChatMessages(msgs);
    });
  }, [token]);

  // ── Subject CRUD ─────────────────────────────────────────────────────────────
  const addSubject = async () => {
    if (!newSubjectName.trim()) return;
    setSavingSubject(true);
    try {
      const res = await fetch(`${BASE}/subjects`, {
        method: 'POST',
        headers: apiHeaders(token),
        body: JSON.stringify({ name: newSubjectName.trim(), color: newSubjectColor }),
      });
      const data = await res.json();
      if (res.ok && data.subject) {
        setSubjects((prev) => [...prev, data.subject]);
      }

      if (uploadedFile) {
        const file = uploadedFile;
        const subjectId = res.ok && data.subject ? data.subject.id : undefined;
        const reader = new FileReader();
        reader.onload = async (e) => {
          const pdfText = e.target?.result as string;
          if (pdfText) {
            await processPdfWithAi({
              pdfText,
              fileName: file.name,
              subjectId,
              generateOptions,
              sessionToken: token,
            });
          }
        };
        reader.readAsText(file);
      }

      setNewSubjectName('');
      setNewSubjectColor('#f97316');
      setUploadedFile(null);
    } finally {
      setSavingSubject(false);
    }
  };

  const deleteSubject = async (id: string) => {
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    await fetch(`${BASE}/subjects/${id}`, {
      method: 'DELETE',
      headers: apiHeaders(token),
    });
  };

  const updateSubjectColor = async (id: string, color: string) => {
    setSubjects((prev) => prev.map((s) => s.id === id ? { ...s, color } : s));
    setEditingSubject(null);
    await fetch(`${BASE}/subjects/${id}`, {
      method: 'PUT',
      headers: apiHeaders(token),
      body: JSON.stringify({ color }),
    });
  };

  // ── Chat ─────────────────────────────────────────────────────────────────────
  const sendChatMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMessage = chatInput.trim();
    const newMessages = [...chatMessages, { role: 'user' as const, content: userMessage }];
    setChatMessages(newMessages);
    setChatInput('');
    setChatLoading(true);
    try {
      const result = await sendAiChat({
        message: userMessage,
        conversationHistory: chatMessages,
        sessionToken: token,
        examType: user.examType,
      });
      setChatMessages([
        ...newMessages,
        { role: 'ai', content: result.ok ? result.message : `⚠️ ${result.error}` },
      ]);
    } catch {
      setChatMessages([
        ...newMessages,
        { role: 'ai', content: '⚠️ Could not reach the server. Try again.' },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); }
  };

  // ── Logout ───────────────────────────────────────────────────────────────────
  const handleLogout = async () => {
    try {
      await fetch(`${BASE}/auth/logout`, {
        method: 'POST',
        headers: apiHeaders(token),
      });
    } finally {
      onLogout();
    }
  };

  // ── Nav tabs ─────────────────────────────────────────────────────────────────
  const tabs = [
    { id: 'dashboard',     label: 'Dashboard',      icon: Home },
    { id: 'practice',      label: 'Practice',        icon: BookOpen },
    { id: 'mockexams',     label: 'Mock Exams',      icon: FileText },
    { id: 'formulas',      label: 'Formulas',        icon: Calculator },
    { id: 'reviewcenters', label: 'Review Centers',  icon: BarChart3 },
    { id: 'community',     label: 'Community',       icon: Users },
    { id: 'settings',      label: 'Add Subject',     icon: Plus },
  ];

  // ── Activity label helper ────────────────────────────────────────────────────
  function activityLabel(a: Progress['recentActivity'][number]): string {
    if (a.type === 'quiz') return `Completed ${a.subjectName} Quiz`;
    if (a.type === 'exam') return `Mock Exam: ${a.examName}`;
    if (a.type === 'study') return `Logged ${a.hours}h study session`;
    return 'Activity';
  }

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#0a0e1a] flex">
      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <div className={`fixed w-64 bg-[#111827] border-r border-[#1f2937] flex flex-col h-screen z-50 transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-6 border-b border-[#1f2937]">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-orange-600 rounded-lg flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold text-white">MakataPH</span>
          </div>
        </div>

        {/* User info */}
        <div className="p-6 border-b border-[#1f2937]">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-orange-600 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-white font-medium">{initials}</span>
            </div>
            <div className="min-w-0">
              <div className="text-white font-medium truncate">{user.name}</div>
              <div className="text-slate-400 text-sm truncate">{user.examType}</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 flex flex-col overflow-hidden">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => { setActiveTab(id); setIsSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg mb-2 transition flex-shrink-0 ${
                activeTab === id ? 'bg-orange-600 text-white' : 'text-slate-400 hover:bg-[#1f2937] hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0 opacity-90" />
              <span className="text-sm">{label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1f2937]">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-[#2a3441] hover:text-white transition"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-auto relative">
        {/* Mobile header */}
        <div className="lg:hidden sticky top-0 bg-[#111827] border-b border-[#1f2937] p-4 flex items-center gap-3 z-30">
          <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-white hover:bg-[#2a3441] rounded-lg transition">
            <Menu className="w-6 h-6 text-white" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold text-white">MakataPH</span>
          </div>
        </div>

        <div className="p-4 md:p-6 lg:p-8 lg:ml-64">

          {/* ── Dashboard tab ──────────────────────────────────────────────── */}
          {activeTab === 'dashboard' && (
            <>
              <div className="mb-6 md:mb-8">
                <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
                  Welcome back, {firstName}!
                </h1>
                <p className="text-orange-300/70 text-sm md:text-base">Track your progress and continue your exam preparation</p>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6 mb-6 md:mb-8">
                {STAT_CARDS.map(({ icon: Icon, iconClass, bgClass, label, sub }) => {
                  const value =
                    label === 'Overall Progress' ? (loading ? '—' : `${progress.overallProgress}%`) :
                    label === 'Quizzes Completed' ? (loading ? '—' : `${progress.quizzesCompleted}`) :
                    label === 'Average Score' ? (loading ? '—' : `${progress.avgScore}%`) :
                    (loading ? '—' : `${progress.studyHours}`);
                  return (
                  <div key={label} className="bg-[#111827] rounded-xl p-4 md:p-6 border border-[#1f2937]">
                    <div className="flex items-center justify-between mb-3 md:mb-4">
                      <div className={`w-10 h-10 md:w-12 md:h-12 ${bgClass} rounded-lg flex items-center justify-center`}>
                        <Icon className={`w-5 h-5 md:w-6 md:h-6 ${iconClass}`} />
                      </div>
                      <span className="text-orange-300/70 text-xs md:text-sm">{sub}</span>
                    </div>
                    <div className="text-xl md:text-2xl font-bold text-white mb-1">{value}</div>
                    <div className="text-orange-300/70 text-xs md:text-sm">{label}</div>
                  </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 mb-6 md:mb-8">
                {/* Subject progress */}
                <div className="bg-[#111827] rounded-xl p-4 md:p-6 border border-[#1f2937]">
                  <h2 className="text-lg md:text-xl font-bold text-white mb-4 md:mb-6">Subject Progress</h2>
                  {loading ? (
                    <div className="space-y-6">
                      {[1,2,3,4].map((i) => (
                        <div key={i} className="animate-pulse">
                          <div className="h-4 bg-[#2a3441] rounded mb-2 w-3/4" />
                          <div className="h-2 bg-[#2a3441] rounded-full" />
                        </div>
                      ))}
                    </div>
                  ) : subjects.length === 0 ? (
                    <div className="text-center py-8 text-orange-300/50 text-sm">
                      No subjects yet. Add one in "Add Subject".
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {subjects.map((s) => (
                        <div key={s.id}>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-orange-200">{s.name}</span>
                            <span className="text-white font-medium">{s.progress}%</span>
                          </div>
                          <div className="w-full bg-[#2a3441] rounded-full h-2">
                            <div
                              className="h-2 rounded-full transition-all duration-500"
                              style={{ width: `${s.progress}%`, backgroundColor: s.color }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent activity */}
                <div className="bg-[#111827] rounded-xl p-4 md:p-6 border border-[#1f2937]">
                  <h2 className="text-lg md:text-xl font-bold text-white mb-4 md:mb-6">Recent Activity</h2>
                  {loading ? (
                    <div className="space-y-4">
                      {[1,2,3].map((i) => (
                        <div key={i} className="animate-pulse h-16 bg-[#2a3441] rounded-lg" />
                      ))}
                    </div>
                  ) : progress.recentActivity.length === 0 ? (
                    <div className="text-center py-8 text-orange-300/50 text-sm">
                      No activity yet. Complete a quiz to get started!
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {progress.recentActivity.slice(0, 5).map((a) => (
                        <div key={a.id} className="flex items-center justify-between p-4 bg-[#0a0e1a]/50 rounded-lg hover:bg-[#2a3441] transition cursor-pointer">
                          <div className="flex-1 min-w-0">
                            <div className="text-white mb-1 truncate">{activityLabel(a)}</div>
                            <div className="text-orange-300/70 text-sm">{timeAgo(a.timestamp)}</div>
                          </div>
                          <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                            {a.score !== undefined && (
                              <span className={`text-sm font-medium ${a.score >= 80 ? 'text-green-400' : 'text-amber-400'}`}>
                                {a.score}%
                              </span>
                            )}
                            {a.hours !== undefined && (
                              <span className="text-sm font-medium text-blue-400">{a.hours}h</span>
                            )}
                            <ChevronRight className="w-5 h-5 text-orange-300/70" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recommendations */}
              <div className="bg-[#111827] rounded-xl p-4 md:p-6 border border-[#1f2937]">
                <div className="flex items-center gap-2 mb-4 md:mb-6">
                  <BarChart3 className="w-5 h-5 md:w-6 md:h-6 text-orange-400" />
                  <h2 className="text-lg md:text-xl font-bold text-white">Recommended for You</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
                  <div className="bg-[#0a0e1a]/50 rounded-lg p-4 hover:bg-[#2a3441] transition cursor-pointer">
                    <div className="text-amber-400 text-sm mb-2">NEEDS ATTENTION</div>
                    <div className="text-white font-medium mb-1">
                      {weakestSubject ? weakestSubject.name : 'Add subjects to get started'}
                    </div>
                    <div className="text-orange-300/70 text-sm">
                      {weakestSubject ? `${weakestSubject.progress}% — keep practicing to improve` : 'Create your first subject'}
                    </div>
                  </div>
                  <div className="bg-[#0a0e1a]/50 rounded-lg p-4 hover:bg-[#2a3441] transition cursor-pointer">
                    <div className="text-orange-400 text-sm mb-2">CONTINUE LEARNING</div>
                    <div className="text-white font-medium mb-1">
                      {subjects[0] ? `${subjects[0].name} Quiz #${progress.quizzesCompleted + 1}` : 'Start your first quiz'}
                    </div>
                    <div className="text-orange-300/70 text-sm">Next in your learning path</div>
                  </div>
                  <div className="bg-[#0a0e1a]/50 rounded-lg p-4 hover:bg-[#2a3441] transition cursor-pointer">
                    <div className="text-green-400 text-sm mb-2">TRY MOCK EXAM</div>
                    <div className="text-white font-medium mb-1">Full Practice Test</div>
                    <div className="text-orange-300/70 text-sm">Test your knowledge comprehensively</div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── Practice tab ──────────────────────────────────────────────── */}
          {activeTab === 'practice' && (
            <div>
              {currentQuizSubject ? (
                <>
                  <button
                    onClick={() => setCurrentQuizSubject(null)}
                    className="flex items-center gap-2 text-orange-300 hover:text-orange-200 mb-6 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Subjects
                  </button>
                  <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">
                    {currentQuizSubject.name} - Practice Quiz
                  </h1>
                  <Quiz
                    subjectId={currentQuizSubject.id}
                    subjectName={currentQuizSubject.name}
                    token={token}
                    onComplete={fetchData}
                  />
                </>
              ) : (
                <>
                  <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">Practice Quizzes</h1>
                  {subjects.length === 0 ? (
                    <div className="bg-[#111827] rounded-xl p-12 border border-[#1f2937] text-center">
                      <BookOpen className="w-16 h-16 text-orange-300/30 mx-auto mb-4" />
                      <div className="text-white font-medium mb-2">No subjects yet</div>
                      <div className="text-orange-300/70 text-sm">Add a subject first to start practising</div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                      {subjects.map((s) => (
                        <div key={s.id} className="bg-[#111827] rounded-xl p-6 border border-[#1f2937]">
                          <div className="flex items-center gap-3 mb-4">
                            <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: s.color }}>
                              <BookOpen className="w-6 h-6 text-white" />
                            </div>
                            <div>
                              <div className="text-white font-medium">{s.name}</div>
                              <div className="text-orange-300/70 text-sm">{s.progress}% completed</div>
                            </div>
                          </div>
                          <div className="w-full bg-[#2a3441] rounded-full h-1.5 mb-4">
                            <div className="h-1.5 rounded-full" style={{ width: `${s.progress}%`, backgroundColor: s.color }} />
                          </div>
                          <button
                            onClick={() => setCurrentQuizSubject({ id: s.id, name: s.name })}
                            className="w-full bg-orange-600 text-white py-2 rounded-lg hover:bg-orange-700 transition"
                          >
                            Start Practice
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Mock Exams tab ────────────────────────────────────────────── */}
          {activeTab === 'mockexams' && (
            <div>
              {currentExam ? (
                <>
                  <button
                    onClick={() => setCurrentExam(null)}
                    className="flex items-center gap-2 text-orange-300 hover:text-orange-200 mb-6 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Exams
                  </button>
                  <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">
                    {currentExam.name}
                  </h1>
                  <MockExam
                    examName={currentExam.name}
                    subjectName={currentExam.subjectName}
                    token={token}
                    onComplete={fetchData}
                  />
                </>
              ) : (
                <>
                  <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">Mock Exams</h1>
                  <div className="space-y-4">
                    {[
                      { name: 'Set A - Full Exam', desc: '20 questions • 180 minutes' },
                      { name: 'Set B - Full Exam', desc: '20 questions • 180 minutes' },
                      { name: 'Set C - Full Exam', desc: '20 questions • 180 minutes' },
                    ].map((exam, i) => (
                      <div key={i} className="bg-[#111827] rounded-xl p-6 border border-[#1f2937] flex items-center justify-between">
                        <div>
                          <div className="text-white font-medium mb-2">{exam.name}</div>
                          <div className="text-orange-300/70 text-sm">{exam.desc}</div>
                        </div>
                        <button
                          onClick={() => setCurrentExam({ name: exam.name, subjectName: 'Full Exam' })}
                          className="bg-orange-600 text-white px-6 py-2 rounded-lg hover:bg-orange-700 transition"
                        >
                          Start Exam
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── Formulas tab ──────────────────────────────────────────────── */}
          {activeTab === 'formulas' && (
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">Formula Reference</h1>
              {subjects.length === 0 ? (
                <div className="bg-[#111827] rounded-xl p-12 border border-[#1f2937] text-center">
                  <Calculator className="w-16 h-16 text-orange-300/30 mx-auto mb-4" />
                  <div className="text-white font-medium mb-2">No subjects yet</div>
                  <div className="text-orange-300/70 text-sm">Add a subject to access formula references</div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {subjects.map((s) => (
                    <div key={s.id} className="bg-[#111827] rounded-xl p-6 border border-[#1f2937]">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: s.color }} />
                          <div className="text-white font-medium">{s.name}</div>
                        </div>
                        <Calculator className="w-5 h-5 text-orange-300/70" />
                      </div>
                      <button className="text-orange-400 hover:text-orange-300 transition">
                        View Formulas →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Review Centers tab ────────────────────────────────────────── */}
          {activeTab === 'reviewcenters' && (
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">Review Centers Marketplace</h1>
              <p className="text-orange-300/70 mb-6">Browse and connect with top review centers across the Philippines</p>

              <div className="bg-[#111827] rounded-xl p-4 md:p-6 border border-[#1f2937] mb-6">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-300/50" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by name, location, or course..."
                      className="w-full pl-10 pr-4 py-2 rounded-lg bg-[#0a0e1a] border border-[#1f2937] text-white placeholder-orange-300/50 focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none"
                    />
                  </div>
                  <select
                    value={selectedExamType}
                    onChange={(e) => setSelectedExamType(e.target.value)}
                    className="px-4 py-2 rounded-lg bg-[#0a0e1a] border border-[#1f2937] text-white focus:ring-2 focus:ring-orange-500 outline-none"
                  >
                    <option value="all">All Courses</option>
                    <option value="civil">Civil Engineering</option>
                    <option value="electrical">Electrical Engineering</option>
                    <option value="mechanical">Mechanical Engineering</option>
                    <option value="nursing">Nursing</option>
                    <option value="accountancy">Accountancy</option>
                    <option value="architecture">Architecture</option>
                    <option value="teacher">Teacher (LET)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                {filteredReviewCenters.map((c) => (
                  <div key={c.id} className="bg-[#111827] rounded-xl border border-[#1f2937] overflow-hidden hover:border-orange-500/50 transition">
                    <div className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <h3 className="text-white font-bold text-lg mb-1">{c.name}</h3>
                          <div className="flex items-center gap-2 text-orange-300/70 text-sm">
                            <MapPin className="w-4 h-4 shrink-0 text-orange-400" />{c.location}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 bg-orange-500/20 px-2 py-1 rounded">
                          <Star className="w-4 h-4 text-orange-400 fill-orange-400" />
                          <span className="text-orange-400 font-medium text-sm">{c.rating}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="bg-[#0a0e1a] rounded-lg p-3">
                          <div className="text-orange-300/70 text-xs mb-1">Passing Rate</div>
                          <div className="text-white font-bold text-lg">{c.passingRate}%</div>
                        </div>
                        <div className="bg-[#0a0e1a] rounded-lg p-3">
                          <div className="text-orange-300/70 text-xs mb-1">Students</div>
                          <div className="text-white font-bold text-lg">{c.students.toLocaleString()}</div>
                        </div>
                      </div>
                      <p className="text-orange-300/70 text-sm mb-4">{c.description}</p>
                      <div className="mb-4">
                        <div className="flex items-center gap-2 text-orange-200 text-xs mb-2">
                          <GraduationCap className="w-4 h-4 shrink-0 text-orange-400" />Courses Offered
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {c.courses.map((course, idx) => (
                            <span key={idx} className="bg-orange-500/10 text-orange-400 text-xs px-2 py-1 rounded">{course}</span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-orange-300/70 text-sm mb-4">
                        <DollarSign className="w-4 h-4 shrink-0 text-orange-400" />{c.price}
                      </div>
                      <div className="flex gap-2">
                        <button className="flex-1 bg-orange-600 text-white py-2 rounded-lg hover:bg-orange-700 transition text-sm font-medium">View Details</button>
                        <button className="px-4 py-2 bg-[#0a0e1a] border border-[#1f2937] text-orange-400 rounded-lg hover:border-orange-500/50 transition text-sm">Contact</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {filteredReviewCenters.length === 0 && (
                <div className="bg-[#111827] rounded-xl p-12 border border-[#1f2937] text-center">
                  <Search className="w-16 h-16 text-orange-300/30 mx-auto mb-4" />
                  <div className="text-white font-medium mb-2">No review centers found</div>
                  <div className="text-orange-300/70 text-sm">Try adjusting your search or filters</div>
                </div>
              )}

              <div className="bg-gradient-to-r from-orange-600/20 to-orange-500/10 border border-orange-500/30 rounded-xl p-6 mt-6">
                <div className="flex flex-col md:flex-row items-center gap-6">
                  <div className="flex-1">
                    <h3 className="text-white font-bold text-xl mb-2">Are you a Review Center?</h3>
                    <p className="text-orange-300/70 mb-4">Join our marketplace and connect with thousands of students preparing for their board exams.</p>
                    <button className="bg-orange-600 text-white px-6 py-3 rounded-lg hover:bg-orange-700 transition font-medium">
                      Register Your Review Center
                    </button>
                  </div>
                  <GraduationCap className="w-24 h-24 text-orange-400/30 flex-shrink-0" />
                </div>
              </div>
            </div>
          )}

          {/* ── Community tab ─────────────────────────────────────────────── */}
          {activeTab === 'community' && (
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">Community</h1>
              <div className="bg-[#111827] rounded-xl p-6 border border-[#1f2937]">
                <div className="text-center py-12">
                  <Users className="w-16 h-16 text-orange-400/40 mx-auto mb-4" />
                  <div className="text-white font-medium mb-2">Connect with fellow exam takers</div>
                  <div className="text-orange-300/70 text-sm">Share tips, ask questions, and support each other</div>
                </div>
              </div>
            </div>
          )}

          {/* ── Add Subject tab ───────────────────────────────────────────── */}
          {activeTab === 'settings' && (
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white mb-4 md:mb-6">Add Subject</h1>

              <div className="bg-[#111827] rounded-xl p-4 md:p-6 border border-[#1f2937] mb-4 md:mb-6">
                <h2 className="text-lg md:text-xl font-bold text-white mb-4">Create New Subject</h2>
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-orange-200 mb-2">Subject Name</label>
                      <input
                        type="text"
                        value={newSubjectName}
                        onChange={(e) => setNewSubjectName(e.target.value)}
                        placeholder="e.g., Physics"
                        className="w-full px-4 py-2 rounded-lg bg-[#0a0e1a] border border-[#1f2937] text-white placeholder-orange-300/50 focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none"
                      />
                    </div>
                    <div className="w-full sm:w-48">
                      <label className="block text-sm font-medium text-orange-200 mb-2">Color</label>
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full border border-[#1f2937] flex-shrink-0" style={{ backgroundColor: newSubjectColor }} />
                        <select
                          value={newSubjectColor}
                          onChange={(e) => setNewSubjectColor(e.target.value)}
                          className="flex-1 px-3 py-2 rounded-lg bg-[#0a0e1a] border border-[#1f2937] text-white focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none"
                        >
                          {COLOR_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>{o.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* PDF upload */}
                  <div>
                    <label className="block text-sm font-medium text-orange-200 mb-2">Upload Study Materials (Optional)</label>
                    <div className="border-2 border-dashed border-[#1f2937] rounded-lg p-6 text-center hover:border-orange-500/50 transition">
                      {uploadedFile ? (
                        <div className="flex items-center justify-between bg-[#0a0e1a] rounded-lg p-4">
                          <div className="flex items-center gap-3">
                            <FileText className="w-8 h-8 text-orange-400" />
                            <div className="text-left">
                              <div className="text-white font-medium">{uploadedFile.name}</div>
                              <div className="text-orange-300/70 text-sm">{(uploadedFile.size / 1024 / 1024).toFixed(2)} MB</div>
                            </div>
                          </div>
                          <button onClick={() => setUploadedFile(null)} className="p-2 text-orange-300 hover:text-red-400 transition">
                            <X className="w-5 h-5 text-current" />
                          </button>
                        </div>
                      ) : (
                        <label className="cursor-pointer">
                          <input type="file" accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f && f.type === 'application/pdf') setUploadedFile(f); }} className="hidden" />
                          <Upload className="w-12 h-12 text-orange-300/50 mx-auto mb-3" />
                          <div className="text-white font-medium mb-1">Upload PDF Document</div>
                          <div className="text-orange-300/70 text-sm">AI will generate practice questions, mock exams, and formulas</div>
                        </label>
                      )}
                    </div>
                  </div>

                  {uploadedFile && (
                    <div>
                      <label className="block text-sm font-medium text-orange-200 mb-3">AI will generate:</label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { key: 'practice', label: 'Practice Quizzes', icon: BookOpen },
                          { key: 'mockExams', label: 'Mock Exams', icon: FileText },
                          { key: 'formulas', label: 'Formulas', icon: Calculator },
                        ].map(({ key, label, icon: Icon }) => (
                          <label key={key} className="flex items-center gap-3 p-3 bg-[#0a0e1a] rounded-lg border border-[#1f2937] cursor-pointer hover:border-orange-500/50 transition">
                            <input
                              type="checkbox"
                              checked={generateOptions[key as keyof typeof generateOptions]}
                              onChange={(e) => setGenerateOptions({ ...generateOptions, [key]: e.target.checked })}
                              className="w-5 h-5 rounded border-[#1f2937] text-orange-600 focus:ring-orange-500 focus:ring-offset-0"
                            />
                            <div className="flex items-center gap-2 text-white">
                              <Icon className="w-4 h-4 shrink-0 text-orange-400" />{label}
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={addSubject}
                      disabled={!newSubjectName.trim() || savingSubject}
                      className="bg-orange-600 text-white px-6 py-2 rounded-lg hover:bg-orange-700 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {savingSubject ? <Loader2 className="w-5 h-5 animate-spin text-white" /> : <Plus className="w-5 h-5 text-white" />}
                      {savingSubject ? 'Adding…' : 'Add Subject'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Manage subjects */}
              <div className="bg-[#111827] rounded-xl p-4 md:p-6 border border-[#1f2937]">
                <h2 className="text-lg md:text-xl font-bold text-white mb-4">Manage Subjects</h2>
                {subjects.length === 0 ? (
                  <div className="text-center py-8 text-orange-300/50 text-sm">No subjects yet</div>
                ) : (
                  <div className="space-y-3">
                    {subjects.map((s) => (
                      <div key={s.id} className="flex items-center justify-between p-4 bg-[#0a0e1a] rounded-lg border border-[#1f2937]">
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
                          <div className="min-w-0">
                            <div className="text-white font-medium truncate">{s.name}</div>
                            <div className="text-orange-300/70 text-sm">{s.progress}% progress</div>
                          </div>
                        </div>
                        {editingSubject === s.id ? (
                          <div className="flex items-center gap-2">
                            <select
                              value={s.color}
                              onChange={(e) => updateSubjectColor(s.id, e.target.value)}
                              className="px-3 py-1 rounded-lg bg-[#111827] border border-[#1f2937] text-white text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                            >
                              {COLOR_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>{o.name}</option>
                              ))}
                            </select>
                            <button onClick={() => setEditingSubject(null)} className="text-orange-300/70 hover:text-white transition text-sm">Done</button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button onClick={() => setEditingSubject(s.id)} className="p-2 text-orange-300 hover:text-orange-400 transition">
                              <Edit2 className="w-4 h-4 text-current" />
                            </button>
                            <button onClick={() => deleteSubject(s.id)} className="p-2 text-orange-300 hover:text-red-400 transition">
                              <Trash2 className="w-4 h-4 text-current" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── AI Chat ─────────────────────────────────────────────────────── */}
        {isChatOpen ? (
          <div className="fixed bottom-0 right-0 left-0 md:bottom-6 md:right-6 md:left-auto w-full md:w-96 h-[100vh] md:h-[600px] bg-[#111827] md:rounded-xl shadow-2xl border-t md:border border-[#1f2937] flex flex-col z-50">
            <div className="flex items-center justify-between p-4 border-b border-[#1f2937]">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 bg-orange-600 rounded-full flex items-center justify-center">
                  <MessageCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-white font-medium">AI Study Assistant</div>
                  <div className="text-orange-300/70 text-xs">Always here to help</div>
                </div>
              </div>
              <button onClick={() => setIsChatOpen(false)} className="p-2 text-orange-300 hover:text-white transition">
                <Minimize2 className="w-5 h-5 text-current" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chatMessages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-lg p-3 whitespace-pre-wrap text-sm ${m.role === 'user' ? 'bg-orange-600 text-white' : 'bg-[#0a0e1a] text-orange-100 border border-[#1f2937]'}`}>
                    {m.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex justify-start">
                  <div className="bg-[#0a0e1a] border border-[#1f2937] rounded-lg p-3">
                    <Loader2 className="w-4 h-4 text-orange-400 animate-spin" />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[#1f2937]">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={handleChatKeyPress}
                  placeholder="Ask me anything about your studies..."
                  disabled={chatLoading}
                  className="flex-1 px-4 py-2 rounded-lg bg-[#0a0e1a] border border-[#1f2937] text-white placeholder-orange-300/50 focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none disabled:opacity-50"
                />
                <button
                  onClick={sendChatMessage}
                  disabled={chatLoading || !chatInput.trim()}
                  className="bg-orange-600 text-white p-2 rounded-lg hover:bg-orange-700 transition disabled:opacity-50"
                >
                  <Send className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setIsChatOpen(true)}
            className="fixed bottom-4 right-4 md:bottom-6 md:right-6 w-12 h-12 md:w-14 md:h-14 bg-orange-600 text-white rounded-full shadow-lg hover:bg-orange-700 transition flex items-center justify-center z-50"
          >
            <MessageCircle className="w-5 h-5 md:w-6 md:h-6 text-white" />
          </button>
        )}
      </div>
    </div>
  );
}
