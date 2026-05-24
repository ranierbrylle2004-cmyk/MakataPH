import { useState, useEffect } from 'react';
import { ChevronRight, Check, X, RotateCcw } from 'lucide-react';
import { API_BASE, apiHeaders } from '@/lib/api';

interface Question {
  id: string;
  text: string;
  options: string[];
  correct: number;
  explanation: string;
}

interface QuizResult {
  id: string;
  correct: boolean;
  explanation: string;
}

interface QuizProps {
  subjectId: string;
  subjectName: string;
  token: string;
  onComplete?: () => void;
}

export function Quiz({ subjectId, subjectName, token, onComplete }: QuizProps) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState<{ score: number; correct: number; total: number; results: QuizResult[] } | null>(null);

  useEffect(() => {
    const loadQuestions = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/questions/${subjectId}`, {
          headers: apiHeaders(token),
        });
        const data = await res.json();
        if (data.questions) {
          setQuestions(data.questions);
        }
      } catch (err) {
        console.error('Failed to load questions:', err);
      } finally {
        setLoading(false);
      }
    };
    loadQuestions();
  }, [subjectId, token]);

  const handleSelectAnswer = (optionIndex: number) => {
    if (submitted) return;
    setAnswers((prev) => ({
      ...prev,
      [questions[currentIndex].id]: optionIndex,
    }));
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleSubmit = async () => {
    const hdrs = apiHeaders(token);
    try {
      const res = await fetch(`${API_BASE}/quiz/submit`, {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          answers,
          subjectId,
          subjectName,
        }),
      });
      const data = await res.json();
      if (data.score !== undefined) {
        setResults(data);
        setSubmitted(true);
        onComplete?.();
      }
    } catch (err) {
      console.error('Failed to submit quiz:', err);
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setAnswers({});
    setSubmitted(false);
    setResults(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-orange-300">Loading questions...</div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="bg-[#111827] rounded-xl p-8 border border-[#1f2937] text-center">
        <p className="text-slate-400">No questions available for this subject yet.</p>
      </div>
    );
  }

  if (submitted && results) {
    return (
      <div className="bg-[#111827] rounded-xl p-6 md:p-8 border border-[#1f2937]">
        <div className="text-center mb-8">
          <div className={`text-6xl font-bold mb-4 ${results.score >= 70 ? 'text-emerald-400' : results.score >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
            {results.score}%
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Quiz Complete!</h3>
          <p className="text-slate-400">
            You got {results.correct} out of {results.total} questions correct
          </p>
        </div>

        <div className="space-y-4 mb-8 max-h-96 overflow-y-auto">
          {results.results.map((r, idx) => (
            <div key={r.id} className="border border-[#1f2937] rounded-lg p-4">
              <div className="flex items-start gap-3 mb-2">
                <div className={`mt-0.5 p-1 rounded ${r.correct ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                  {r.correct ? <Check className="w-4 h-4 text-emerald-400" /> : <X className="w-4 h-4 text-red-400" />}
                </div>
                <div className="flex-1">
                  <p className="text-white font-medium">Question {idx + 1}</p>
                  <p className={`text-sm ${r.correct ? 'text-emerald-400' : 'text-red-400'}`}>
                    {r.correct ? 'Correct' : 'Incorrect'}
                  </p>
                </div>
              </div>
              <p className="text-slate-400 text-sm ml-8">{r.explanation}</p>
            </div>
          ))}
        </div>

        <button
          onClick={handleReset}
          className="w-full bg-orange-600 hover:bg-orange-700 text-white font-medium py-3 rounded-lg flex items-center justify-center gap-2 transition"
        >
          <RotateCcw className="w-4 h-4" />
          Try Again
        </button>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const selectedAnswer = answers[currentQuestion.id];
  const progress = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="bg-[#111827] rounded-xl p-6 md:p-8 border border-[#1f2937]">
      {/* Progress bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-slate-400 text-sm">Question {currentIndex + 1} of {questions.length}</span>
          <span className="text-slate-400 text-sm">{progress}%</span>
        </div>
        <div className="h-2 bg-[#1f2937] rounded-full overflow-hidden">
          <div
            className="h-full bg-orange-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question */}
      <div className="mb-6">
        <h3 className="text-lg md:text-xl font-bold text-white mb-6">{currentQuestion.text}</h3>

        {/* Options */}
        <div className="space-y-3">
          {currentQuestion.options.map((option, idx) => (
            <button
              key={idx}
              onClick={() => handleSelectAnswer(idx)}
              disabled={submitted}
              className={`w-full text-left p-4 rounded-lg border-2 transition ${
                selectedAnswer === idx
                  ? 'border-orange-500 bg-orange-500/10'
                  : 'border-[#1f2937] bg-[#0a0e1a] hover:border-[#2a3441]'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-6 h-6 rounded border-2 flex items-center justify-center ${
                  selectedAnswer === idx
                    ? 'border-orange-500 bg-orange-500'
                    : 'border-[#2a3441]'
                }`}>
                  {selectedAnswer === idx && <Check className="w-4 h-4 text-white" />}
                </div>
                <span className="text-white">{option}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex gap-3">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0}
          className="flex-1 py-3 px-4 rounded-lg border border-[#1f2937] text-white hover:bg-[#1f2937] disabled:opacity-50 disabled:cursor-not-allowed transition"
        >
          Previous
        </button>
        
        {currentIndex < questions.length - 1 ? (
          <button
            onClick={handleNext}
            className="flex-1 py-3 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-medium flex items-center justify-center gap-2 transition"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={Object.keys(answers).length < questions.length}
            className="flex-1 py-3 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-medium transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Submit Quiz
          </button>
        )}
      </div>
    </div>
  );
}
