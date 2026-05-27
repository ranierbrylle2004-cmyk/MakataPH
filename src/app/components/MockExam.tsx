import { useState, useEffect } from 'react';
import { ChevronRight, Check, X, RotateCcw, Clock } from 'lucide-react';
import { API_BASE, apiHeaders } from '@/lib/api';

interface Question {
  id: string;
  text: string;
  options: string[];
  correct: number;
  explanation: string;
}

interface ExamResult {
  id: string;
  correct: boolean;
  explanation: string;
}

interface MockExamProps {
  examName: string;
  subjectName?: string;
  token: string;
  onComplete?: () => void;
}

export function MockExam({ examName, subjectName, token, onComplete }: MockExamProps) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState<{ score: number; correct: number; total: number; results: ExamResult[] } | null>(null);
  const [timeRemaining, setTimeRemaining] = useState(180 * 60); // 180 minutes in seconds

  // ── Fetch exam questions ──────────────────────────────────────────────
  useEffect(() => {
    const loadExam = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/exams`, {
          method: 'POST',
          headers: apiHeaders(token),
          body: JSON.stringify({
            name: examName,
            subjectName: subjectName || 'Full Exam',
          }),
        });
        const data = await res.json();
        if (data.exam?.questions) {
          setQuestions(data.exam.questions);
        }
      } catch (err) {
        console.error('Failed to load exam:', err);
      } finally {
        setLoading(false);
      }
    };
    loadExam();
  }, [examName, subjectName, token]);

  // ── Timer ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (submitted) return;
    const interval = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 0) {
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [submitted]);

  // ── Format time display ───────────────────────────────────────────────
  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // ── Handle option selection ───────────────────────────────────────────
  const handleSelectOption = (optionIndex: number) => {
    if (submitted) return;
    const q = questions[currentIndex];
    setAnswers((prev) => ({ ...prev, [q.id]: optionIndex }));
  };

  // ── Handle previous ───────────────────────────────────────────────────
  const handlePrevious = () => {
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  // ── Handle next ───────────────────────────────────────────────────────
  const handleNext = () => {
    if (currentIndex < questions.length - 1) setCurrentIndex(currentIndex + 1);
  };

  // ── Submit exam ───────────────────────────────────────────────────────
  const handleSubmit = async () => {
    const hdrs = apiHeaders(token);
    try {
      const res = await fetch(`${API_BASE}/quiz/submit`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          answers,
          subjectId: null,
          subjectName: examName,
        }),
      });
      const data = await res.json();
      if (data.score !== undefined) {
        setResults(data);
        setSubmitted(true);
        onComplete?.();
      }
    } catch (err) {
      console.error('Failed to submit exam:', err);
    }
  };

  // ── Reset exam ────────────────────────────────────────────────────────
  const handleReset = () => {
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
    setResults(null);
    setTimeRemaining(180 * 60);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-center">
          <div className="w-12 h-12 rounded-full border-4 border-orange-500/20 border-t-orange-500 animate-spin mx-auto mb-4" />
          <div className="text-white">Loading exam...</div>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="bg-[#111827] rounded-xl p-12 border border-[#1f2937] text-center">
        <Clock className="w-16 h-16 text-orange-300/30 mx-auto mb-4" />
        <div className="text-white font-medium mb-2">No questions available</div>
        <div className="text-orange-300/70 text-sm">Unable to load exam questions</div>
      </div>
    );
  }

  if (submitted && results) {
    const scoreColor = results.score >= 70 ? 'text-green-400' : results.score >= 50 ? 'text-amber-400' : 'text-red-400';
    const scoreBgColor = results.score >= 70 ? 'bg-green-500/20' : results.score >= 50 ? 'bg-amber-500/20' : 'bg-red-500/20';

    return (
      <div className="space-y-6">
        <div className={`${scoreBgColor} rounded-xl p-8 border border-orange-500/20 text-center`}>
          <div className={`text-5xl font-bold ${scoreColor} mb-2`}>{results.score}%</div>
          <h3 className="text-2xl font-bold text-white mb-2">Exam Complete!</h3>
          <p className="text-orange-300/70">You got {results.correct} out of {results.total} questions correct</p>
        </div>

        <div className="space-y-4">
          <h3 className="text-xl font-bold text-white">Answer Review</h3>
          {results.results.map((r, idx) => (
            <div key={idx} className="bg-[#111827] rounded-lg p-4 border border-[#1f2937]">
              <div className="flex items-start gap-3 mb-2">
                <div className="flex-shrink-0 mt-1">
                  {r.correct ? (
                    <Check className="w-5 h-5 text-green-400" />
                  ) : (
                    <X className="w-5 h-5 text-red-400" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-white font-medium">Question {idx + 1}</p>
                  <p className={r.correct ? 'text-green-400 text-sm' : 'text-red-400 text-sm'}>
                    {r.correct ? 'Correct' : 'Incorrect'}
                  </p>
                </div>
              </div>
              <p className="text-orange-300/70 text-sm ml-8">{r.explanation}</p>
            </div>
          ))}
        </div>

        <button
          onClick={handleReset}
          className="w-full bg-orange-600 text-white px-6 py-3 rounded-lg hover:bg-orange-700 transition flex items-center justify-center gap-2 font-medium"
        >
          <RotateCcw className="w-5 h-5" />
          Try Another Exam
        </button>
      </div>
    );
  }

  const current = questions[currentIndex];
  const selectedOption = answers[current.id];
  const progress = ((currentIndex + 1) / questions.length) * 100;

  return (
    <div className="space-y-6">
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-orange-300 text-sm font-medium">Question {currentIndex + 1} of {questions.length}</div>
          <div className="h-2 w-64 bg-[#1f2937] rounded-full overflow-hidden mt-2">
            <div className="h-full bg-orange-500 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>
        <div className={`text-2xl font-bold font-mono ${timeRemaining < 600 ? 'text-red-400' : 'text-orange-400'}`}>
          {formatTime(timeRemaining)}
        </div>
      </div>

      {/* ── Question ──────────────────────────────────────────────────────── */}
      <div className="space-y-6">
        <h3 className="text-xl font-bold text-white">{current.text}</h3>

        {/* ── Options ───────────────────────────────────────────────────────── */}
        <div className="grid gap-3">
          {current.options.map((option, idx) => (
            <button
              key={idx}
              onClick={() => handleSelectOption(idx)}
              disabled={submitted}
              className={`p-4 rounded-lg border-2 transition text-left font-medium ${
                selectedOption === idx
                  ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                  : 'bg-[#111827] border-[#1f2937] text-white hover:border-orange-500/50'
              } ${submitted ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  selectedOption === idx ? 'bg-orange-500 border-orange-500' : 'border-[#4b5563]'
                }`}>
                  {selectedOption === idx && <Check className="w-4 h-4 text-white" />}
                </div>
                <span>{option}</span>
              </div>
            </button>
          ))}
        </div>

        {/* ── Navigation ────────────────────────────────────────────────────────── */}
        <div className="flex gap-3 justify-between pt-4">
          <button
            onClick={handlePrevious}
            disabled={currentIndex === 0}
            className="px-4 py-2 rounded-lg bg-[#1f2937] text-white hover:bg-[#2a3441] disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            Previous
          </button>

          {currentIndex === questions.length - 1 ? (
            <button
              onClick={handleSubmit}
              disabled={!answers[current.id]}
              className="px-6 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
            >
              Submit Exam
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="px-6 py-2 rounded-lg bg-orange-600 text-white hover:bg-orange-700 transition flex items-center gap-2"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
