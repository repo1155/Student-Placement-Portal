import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, Award, BookOpenText, Brain, Calculator, CheckCircle2,
  Code2, ExternalLink, Flame, LockKeyhole, Search, Sparkles, Target
} from 'lucide-react';
import { api } from '../../api';
import Button from '../../components/Button';

const icons = { Calculator, Brain, BookOpenText, Code2 };
const studyMaterials = [
  {
    title: 'LeetCode Explore',
    provider: 'LeetCode',
    description: 'Guided learning cards and study plans for data structures and algorithms.',
    topics: 'Algorithms · Interview prep',
    url: 'https://leetcode.com/explore/'
  },
  {
    title: 'JavaScript Guide',
    provider: 'MDN Web Docs',
    description: 'A practical guide to JavaScript language fundamentals and core concepts.',
    topics: 'JavaScript · Programming',
    url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide'
  },
  {
    title: 'Algorithms and Data Structures',
    provider: 'freeCodeCamp',
    description: 'Interactive lessons and projects covering JavaScript algorithms and data structures.',
    topics: 'JavaScript · Algorithms',
    url: 'https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/'
  },
  {
    title: 'Math Courses',
    provider: 'Khan Academy',
    description: 'Free lessons and exercises for arithmetic, algebra, statistics, and more.',
    topics: 'Math · Aptitude',
    url: 'https://www.khanacademy.org/math'
  },
  {
    title: 'Algorithm Visualizations',
    provider: 'VisuAlgo',
    description: 'Explore interactive visualizations of common data structures and algorithms.',
    topics: 'Data structures · Algorithms',
    url: 'https://visualgo.net/en'
  }
];

function formatDuration(seconds) {
  const minutes = Math.round(seconds / 60);
  return `${minutes} min`;
}

export default function PracticePage({ onStart, onOpenResult, onResumeAttempt }) {
  const [categories, setCategories] = useState([]);
  const [modes, setModes] = useState([]);
  const [selectedMode, setSelectedMode] = useState('standard');
  const [selectedTopics, setSelectedTopics] = useState({});
  const [attempts, setAttempts] = useState([]);
  const [leetcode, setLeetcode] = useState({ minimumTarget: 150, completedCount: 0, questions: [] });
  const [leetcodeSearch, setLeetcodeSearch] = useState('');
  const [leetcodeDifficulty, setLeetcodeDifficulty] = useState('All');
  const [leetcodeTopic, setLeetcodeTopic] = useState('All');
  const [leetcodeUpdating, setLeetcodeUpdating] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api('/practice/categories'),
      api('/practice/attempts/mine'),
      api('/practice/leetcode')
    ])
      .then(([categoryResult, attemptResult, leetcodeResult]) => {
        if (!active) return;
        setCategories(categoryResult.categories);
        setModes(categoryResult.modes || categoryResult.categories[0]?.modes || []);
        setAttempts(attemptResult.attempts);
        setLeetcode(leetcodeResult);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const completedAttempts = useMemo(() => attempts.filter((attempt) => attempt.status === 'completed'), [attempts]);
  const activeAttempts = useMemo(() => attempts.filter((attempt) => attempt.status === 'in_progress'), [attempts]);
  const averageScore = completedAttempts.length
    ? Math.round(completedAttempts.reduce((sum, attempt) => sum + attempt.score, 0) / completedAttempts.length)
    : 0;
  const bestScore = completedAttempts.length
    ? Math.max(...completedAttempts.map((attempt) => attempt.score))
    : 0;
  const leetcodeTopics = useMemo(
    () => [...new Set(leetcode.questions.map((question) => question.topic))].sort(),
    [leetcode.questions]
  );
  const filteredLeetcode = useMemo(() => leetcode.questions.filter((question) => {
    const matchesSearch = `${question.id} ${question.title} ${question.topic}`
      .toLowerCase()
      .includes(leetcodeSearch.trim().toLowerCase());
    const matchesDifficulty = leetcodeDifficulty === 'All' || question.difficulty === leetcodeDifficulty;
    const matchesTopic = leetcodeTopic === 'All' || question.topic === leetcodeTopic;
    return matchesSearch && matchesDifficulty && matchesTopic;
  }), [leetcode.questions, leetcodeSearch, leetcodeDifficulty, leetcodeTopic]);

  async function toggleLeetcodeQuestion(question) {
    setLeetcodeUpdating(question.id);
    try {
      const result = await api(`/practice/leetcode/${question.id}/completed`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !question.completed })
      });
      setLeetcode((current) => ({
        ...current,
        completedCount: result.completedCount,
        questions: current.questions.map((item) => item.id === question.id
          ? { ...item, completed: !question.completed, completedAt: !question.completed ? new Date().toISOString() : null }
          : item)
      }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLeetcodeUpdating('');
    }
  }

  return <main className="practice-main">
    <section className="practice-hero">
      <div className="practice-hero-copy">
        <div className="eyebrow"><span className="eyebrow-line" /> YOUR SKILLS, ONE QUESTION AT A TIME</div>
        <h1>Practice with purpose<span className="brand-dot">.</span></h1>
        <p>Short, focused challenges with clear explanations. Build the confidence to show what you know.</p>
        <div className="practice-hero-points">
          <span><CheckCircle2 size={15} /> Original practice questions</span>
          <span><CheckCircle2 size={15} /> Explanations after every quiz</span>
          <span><CheckCircle2 size={15} /> Your progress, saved</span>
        </div>
      </div>
      <div className="practice-hero-art" aria-hidden="true">
        <div className="practice-art-orbit orbit-one" /><div className="practice-art-orbit orbit-two" />
        <div className="practice-art-badge"><Target size={27} /><span>One step<br />sharper.</span></div>
        <div className="practice-art-spark spark-a">✳</div><div className="practice-art-spark spark-b">✦</div>
      </div>
    </section>

    <section className="practice-overview" aria-label="Practice progress">
      <article><span className="overview-icon"><Flame size={17} /></span><div><small>Quizzes completed</small><strong>{completedAttempts.length}</strong></div></article>
      <article><span className="overview-icon"><Target size={17} /></span><div><small>Average score</small><strong>{completedAttempts.length ? `${averageScore}%` : '—'}</strong></div></article>
      <article><span className="overview-icon"><Award size={17} /></span><div><small>Personal best</small><strong>{completedAttempts.length ? `${bestScore}%` : '—'}</strong></div></article>
    </section>

    <section className="practice-catalog">
      <div className="practice-section-heading">
        <div><div className="eyebrow">PICK YOUR NEXT CHALLENGE</div><h2>Choose a practice track</h2></div>
        <span>Choose a length and focus area</span>
      </div>
      {error && <div className="error-banner" role="alert"><span>{error}</span><button onClick={() => window.location.reload()}>Try again</button></div>}
      {loading ? <div className="loading-state"><span className="spinner" />Preparing your practice tracks…</div> : <>
      <div className="practice-mode-picker" role="radiogroup" aria-label="Choose quiz length">
        {modes.map((mode) => <button
          className={`practice-mode-option ${selectedMode === mode.id ? 'selected' : ''}`}
          key={mode.id}
          onClick={() => setSelectedMode(mode.id)}
          role="radio"
          aria-checked={selectedMode === mode.id}
        >
          <strong>{mode.name}</strong>
          <span>{mode.questionCount} questions · {formatDuration(mode.durationSeconds)}</span>
        </button>)}
      </div>
      <div className="practice-track-grid">
        {categories.map((category, index) => {
          const Icon = icons[category.icon] || BookOpenText;
          const categoryAttempts = completedAttempts.filter((attempt) => attempt.category === category.id);
          const personalBest = categoryAttempts.length ? Math.max(...categoryAttempts.map((attempt) => attempt.score)) : null;
          const mode = modes.find((item) => item.id === selectedMode);
          return <article className={`practice-track track-tone-${index}`} key={category.id}>
            <div className="track-card-top">
              <span className="track-icon"><Icon size={21} /></span>
              <span className="track-question-count">Personalized practice</span>
            </div>
            <div className="track-overline">PRACTICE TRACK {String(index + 1).padStart(2, '0')}</div>
            <h3>{category.name}</h3>
            <p>{category.description}</p>
            <label className="practice-topic-select">
              Focus area
              <select
                value={selectedTopics[category.id] || ''}
                onChange={(event) => setSelectedTopics((current) => ({ ...current, [category.id]: event.target.value }))}
              >
                <option value="">All topics</option>
                {category.topics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
              </select>
            </label>
            <div className="track-meta">
              <span>{mode?.questionCount || 10} questions / quiz</span>
              <span>{formatDuration(mode?.durationSeconds || 15 * 60)}</span>
            </div>
            <div className="track-footer">
              <span>{personalBest === null ? 'A fresh start' : `Personal best · ${personalBest}%`}</span>
              <Button onClick={() => onStart(category.id, selectedMode, selectedTopics[category.id] || null)}>Start practice <ArrowRight size={15} /></Button>
            </div>
          </article>;
        })}
      </div></>}
    </section>

    <section className="leetcode-practice">
      <div className="practice-section-heading leetcode-heading">
        <div><div className="eyebrow">CODING INTERVIEW PRACTICE</div><h2>LeetCode question bank</h2></div>
        <span>{leetcode.completedCount} / {leetcode.minimumTarget} completed</span>
      </div>
      <div className="leetcode-progress" aria-label="LeetCode completion progress">
        <div
          className="leetcode-progress-fill"
          style={{ width: `${Math.min(100, (leetcode.completedCount / leetcode.minimumTarget) * 100)}%` }}
        />
      </div>
      <div className="leetcode-controls">
        <label className="leetcode-search">
          <Search size={14} />
          <input
            value={leetcodeSearch}
            onChange={(event) => setLeetcodeSearch(event.target.value)}
            placeholder="Search title, ID, or topic"
            aria-label="Search LeetCode questions"
          />
        </label>
        <select value={leetcodeDifficulty} onChange={(event) => setLeetcodeDifficulty(event.target.value)} aria-label="Filter by difficulty">
          {['All', 'Easy', 'Medium', 'Hard'].map((difficulty) => <option key={difficulty}>{difficulty}</option>)}
        </select>
        <select value={leetcodeTopic} onChange={(event) => setLeetcodeTopic(event.target.value)} aria-label="Filter by topic">
          <option>All</option>
          {leetcodeTopics.map((topic) => <option key={topic}>{topic}</option>)}
        </select>
      </div>
      <div className="leetcode-table-wrap">
        <table className="leetcode-table">
          <thead>
            <tr><th>Complete</th><th>Question</th><th>Topic</th><th>Difficulty</th><th>Link</th></tr>
          </thead>
          <tbody>
            {filteredLeetcode.map((question) => <tr key={question.id} className={question.completed ? 'leetcode-completed' : ''}>
              <td>
                <button
                  className={`leetcode-check ${question.completed ? 'checked' : ''}`}
                  type="button"
                  aria-label={`${question.completed ? 'Mark incomplete' : 'Mark complete'}: ${question.title}`}
                  aria-pressed={question.completed}
                  disabled={leetcodeUpdating === question.id}
                  onClick={() => toggleLeetcodeQuestion(question)}
                >
                  {question.completed && <CheckCircle2 size={15} />}
                </button>
              </td>
              <td><strong>{question.title}</strong><small>#{question.id}</small></td>
              <td><span className="leetcode-topic">{question.topic}</span></td>
              <td><span className={`leetcode-difficulty difficulty-${question.difficulty.toLowerCase()}`}>{question.difficulty}</span></td>
              <td><a className="leetcode-link" href={question.url} target="_blank" rel="noreferrer" aria-label={`Open ${question.title} on LeetCode`}>Open <ExternalLink size={13} /></a></td>
            </tr>)}
          </tbody>
        </table>
        {filteredLeetcode.length === 0 && <div className="leetcode-empty">No LeetCode questions match these filters.</div>}
      </div>
    </section>

    <section className="study-materials">
      <div className="practice-section-heading">
        <div><div className="eyebrow">KEEP LEARNING</div><h2>Study materials</h2></div>
        <span>Curated external learning resources</span>
      </div>
      <div className="study-material-grid">
        {studyMaterials.map((material) => <article className="study-material-card" key={material.title}>
          <div className="study-material-provider"><BookOpenText size={16} /><span>{material.provider}</span></div>
          <h3>{material.title}</h3>
          <p>{material.description}</p>
          <span className="study-material-topics">{material.topics}</span>
          <a href={material.url} target="_blank" rel="noreferrer">
            Open resource <ExternalLink size={13} />
          </a>
        </article>)}
      </div>
    </section>

    <section className="practice-lower-grid">
      <div className="practice-tip">
        <div className="tip-icon"><Sparkles size={18} /></div>
        <div><span className="eyebrow">A BETTER WAY TO LEARN</span><h3>Review the reasoning, not just the score.</h3><p>After each timed set, see why the right answer works and where you can improve. Every question is written for this portal.</p></div>
      </div>
      <div className="practice-recent">
        <div className="practice-recent-heading"><h3>Recent practice</h3><span>{completedAttempts.length} completed</span></div>
        {activeAttempts.map((attempt) => (
          <button className="recent-attempt resume-attempt" key={attempt.id} onClick={() => onResumeAttempt(attempt.id)}>
            <span><strong>{categories.find((category) => category.id === attempt.category)?.name || attempt.category}</strong><small>In progress · started {new Date(attempt.startedAt).toLocaleDateString()}</small></span>
            <b>Continue <ArrowRight size={13} /></b>
          </button>
        ))}
        {completedAttempts.length ? completedAttempts.slice(0, 4).map((attempt) => (
          <button className="recent-attempt" key={attempt.id} onClick={() => onOpenResult(attempt.id)}>
            <span><strong>{categories.find((category) => category.id === attempt.category)?.name || attempt.category}</strong><small>{new Date(attempt.completedAt).toLocaleDateString()}</small></span>
            <b>{attempt.score}%</b>
          </button>
        )) : activeAttempts.length === 0 && <div className="practice-first-run"><LockKeyhole size={16} /><span>Your quiz history will appear here after your first practice.</span></div>}
      </div>
    </section>
  </main>;
}
