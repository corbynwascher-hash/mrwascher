import { useEffect, useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";

// Code Coach Chatbot
// Purpose: Help a student declare what they are building, what stack they're using,
// paste/write code, get automated checks, and apply suggested fixes. You can also
// plug in an LLM by wiring up the analyzeWithLLM() function.

export default function CodeCoach() {
  const [language, setLanguage] = useState("javascript");
  const [framework, setFramework] = useState("");
  const [libraries, setLibraries] = useState("");
  const [goal, setGoal] = useState("");
  const [code, setCode] = useState(getStarter(language));
  const [chat, setChat] = useState([
    {
      role: "bot",
      text:
        "Tell me your stack (language, framework, libraries) and what you're trying to build. Paste your code when you're ready. Then click Analyze Code to get suggestions."
    }
  ]);
  const [userMsg, setUserMsg] = useState("");
  const [thinking, setThinking] = useState(false);
  const [diagnostics, setDiagnostics] = useState([]); // array of {rule, message, range?, fix?}
  const [proposed, setProposed] = useState(null); // {summary, newCode}
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat, thinking]);

  function push(role, text) {
    setChat((c) => [...c, { role, text }]);
  }

  function handleSend() {
    const msg = userMsg.trim();
    if (!msg) return;
    push("user", msg);
    setUserMsg("");
    // Very small intent engine to guide students
    const reply = ruleBasedHelp(msg, language);
    push("bot", reply);
  }

  async function analyzeCode() {
    setThinking(true);
    // 1) Rule-based static checks
    const rules = runStaticChecks(code, language);

    // 2) Optional: call your LLM for deeper review (disabled by default)
    // const ai = await analyzeWithLLM({ language, framework, libraries, goal, code });

    const merged = [...rules /*, ...(ai?.issues ?? [])*/];
    setDiagnostics(merged);

    // Try building a simple auto-fix proposal
    const { newCode, summary } = applyAutoFixes(code, merged, language);
    if (newCode !== code) {
      setProposed({ summary, newCode });
      push(
        "bot",
        `I found ${merged.length} potential issues and prepared some safe fixes. Review the proposal below and click Apply Fixes if it looks good.\n\nSummary: ${summary}`
      );
    } else {
      setProposed(null);
      push("bot", `I reviewed your ${language} code and didn't find any quick auto-fixes. Check the notes below.`);
    }

    setThinking(false);
  }

  function applyProposal() {
    if (!proposed) return;
    setCode(proposed.newCode);
    push("bot", "Applied the proposed fixes. Re-run Analyze Code to verify.");
    setProposed(null);
  }

  function resetStarter(lang) {
    setLanguage(lang);
    const starter = getStarter(lang);
    setCode(starter);
    push("bot", `Switched editor to ${lang}. I loaded a small starter snippet to get you going.`);
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left column: project context + chat */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          <section className="bg-white rounded-2xl shadow border p-4">
            <h2 className="text-lg font-semibold">Project Setup</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-sm font-medium">Language</label>
                <select
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                  value={language}
                  onChange={(e) => resetStarter(e.target.value)}
                >
                  <option value="javascript">JavaScript</option>
                  <option value="typescript">TypeScript</option>
                  <option value="python">Python</option>
                  <option value="html">HTML</option>
                  <option value="css">CSS</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium">Framework (optional)</label>
                <input
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                  placeholder="React, Flask, Django, Express, etc."
                  value={framework}
                  onChange={(e) => setFramework(e.target.value)}
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium">Libraries (comma-separated)</label>
                <input
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                  placeholder="Axios, NumPy, Three.js, etc."
                  value={libraries}
                  onChange={(e) => setLibraries(e.target.value)}
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium">What are you building?</label>
                <textarea
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                  placeholder="Describe your app or feature in 1–3 sentences."
                  rows={3}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
              </div>
            </div>
            <div className="text-xs text-slate-500 mt-2">
              Tip: The bot uses these details to tailor tips and checks.
            </div>
          </section>

          <section className="bg-white rounded-2xl shadow border p-4 flex flex-col h-[520px]">
            <h2 className="text-lg font-semibold mb-2">Code Coach Chat</h2>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {chat.map((m, i) => (
                <Bubble key={i} role={m.role} text={m.text} />
              ))}
              {thinking && <Bubble role="bot" text="Thinking…" />}
              <div ref={bottomRef} />
            </div>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
            >
              <input
                className="flex-1 border rounded-xl px-3 py-2"
                placeholder="Ask about loops, API calls, file structure, etc."
                value={userMsg}
                onChange={(e) => setUserMsg(e.target.value)}
              />
              <button className="px-4 py-2 bg-black text-white rounded-xl">Send</button>
            </form>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <Quick onClick={() => setUserMsg("How do I make a GET request?")}>GET request</Quick>
              <Quick onClick={() => setUserMsg("Why is my for loop not running?")}>For loop</Quick>
              <Quick onClick={() => setUserMsg("How do I import a module?")}>Import module</Quick>
              <Quick onClick={() => setUserMsg("How do I fix a null/undefined error?")}>Null error</Quick>
            </div>
          </section>
        </div>

        {/* Right column: editor + analysis */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <section className="bg-white rounded-2xl shadow border overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b">
              <h2 className="text-lg font-semibold">Editor</h2>
              <div className="text-sm text-slate-600">Language mode: {language}</div>
            </div>
            <Editor
              height="380px"
              defaultLanguage={language === "html" ? "html" : language}
              language={language === "html" ? "html" : language}
              value={code}
              onChange={(v) => setCode(v ?? "")}
              options={{ fontSize: 14, minimap: { enabled: false }, wordWrap: "on" }}
            />
          </section>

          <section className="bg-white rounded-2xl shadow border p-4">
            <div className="flex items-center gap-2">
              <button
                onClick={analyzeCode}
                className="px-4 py-2 bg-black text-white rounded-xl"
              >
                Analyze Code
              </button>
              {proposed && (
                <button onClick={applyProposal} className="px-4 py-2 border rounded-xl">
                  Apply Fixes
                </button>
              )}
            </div>

            <div className="mt-4">
              <h3 className="font-semibold">Findings</h3>
              {diagnostics.length === 0 ? (
                <p className="text-sm text-slate-600">No results yet. Click Analyze Code.</p>
              ) : (
                <ul className="list-disc pl-6 text-sm space-y-1">
                  {diagnostics.map((d, i) => (
                    <li key={i}>
                      <span className="font-medium">[{d.rule}]</span> {d.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {proposed && (
              <div className="mt-4">
                <h3 className="font-semibold">Proposed Changes</h3>
                <p className="text-sm text-slate-700 mb-2">{proposed.summary}</p>
                <DiffPreview before={code} after={proposed.newCode} />
              </div>
            )}

            <div className="mt-6 text-xs text-slate-500">
              Note: This includes basic static checks. For deeper reviews, wire an LLM in
              <code> analyzeWithLLM()</code>.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Bubble({ role, text }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] px-4 py-2 rounded-2xl text-[14px] leading-6 whitespace-pre-wrap shadow ${
          isUser ? "bg-black text-white" : "bg-slate-100 text-slate-900"
        }`}
      >
        {text}
      </div>
    </div>
  );
}

function Quick({ children, onClick }) {
  return (
    <button onClick={onClick} className="px-2 py-1 border rounded-full">
      {children}
    </button>
  );
}

function getStarter(lang) {
  switch (lang) {
    case "javascript":
      return `// Starter JS\nfunction greet(name){\n  console.log('Hello, '+name)\n}\n\ngreet('World')\n`;
    case "typescript":
      return `// Starter TS\nfunction greet(name: string){\n  console.log('Hello, '+name)\n}\n\ngreet('World')\n`;
    case "python":
      return `# Starter Python\nname = "World"\nprint("Hello, " + name)\n`;
    case "html":
      return `<!doctype html>\n<html>\n  <head><meta charset=\"utf-8\"><title>Starter</title></head>\n  <body>\n    <img src=\"logo.png\">\n    <script>console.log('Ready')</script>\n  </body>\n</html>`;
    case "css":
      return `/* Starter CSS */\nimg{ max-width:100%; }\n`;
    default:
      return "";
  }
}

// --- Rule-based helper replies by language ---
function ruleBasedHelp(msg, lang) {
  const lower = msg.toLowerCase();
  if (/get request|fetch|axios/.test(lower)) {
    if (lang === "javascript" || lang === "typescript") {
      return `JS GET example:\n\nfetch('https://api.example.com/items')\n  .then(r => r.json())\n  .then(data => console.log(data))\n  .catch(err => console.error(err));`;
    }
    if (lang === "python") {
      return `Python GET example (requests):\n\nimport requests\nresp = requests.get('https://api.example.com/items')\nprint(resp.json())`;
    }
  }
  if (/for loop|loop/.test(lower)) {
    if (lang === "javascript" || lang === "typescript") {
      return `for (let i = 0; i < items.length; i++) {\n  console.log(items[i]);\n}`;
    }
    if (lang === "python") {
      return `for item in items:\n    print(item)`;
    }
  }
  if (/import/.test(lower)) {
    if (lang === "javascript" || lang === "typescript") {
      return `ES Module import:\nimport thing from './thing.js'`;
    }
    if (lang === "python") {
      return `Python import:\nimport module_name`;
    }
  }
  if (/null|undefined|none/.test(lower)) {
    if (lang === "javascript" || lang === "typescript") {
      return `Guard against null/undefined:\nif (value == null) {\n  // handle null or undefined\n}`;
    }
    if (lang === "python") {
      return `Guard against None:\nif value is None:\n    # handle missing value`;
    }
  }
  return `Thanks! I noted that you're using ${lang}. Tell me what you're trying to build and paste your code — then click Analyze Code.`;
}

// --- Static check rules & auto-fixes ---
function runStaticChecks(code, lang) {
  const issues = [];
  if (lang === "javascript" || lang === "typescript") {
    // 1) var -> let/const
    if (/\bvar\s+/.test(code)) {
      issues.push({
        rule: "no-var",
        message: "Use let/const instead of var for block scoping.",
        fix: (src) => src.replace(/\bvar\s+/g, "let ")
      });
    }
    // 2) == -> === (but not when part of !==)
    if (/[^=!]==[^=]/.test(code)) {
      issues.push({
        rule: "eqeqeq",
        message: "Use strict equality (===) instead of ==.",
        fix: (src) => src.replace(/([^=!])==([^=])/g, "$1===\$2")
      });
    }
    // 3) Quick syntax check for JS using Function constructor (best-effort)
    try {
      // eslint-disable-next-line no-new-func
      new Function(code);
    } catch (err) {
      issues.push({ rule: "syntax", message: `Syntax error: ${err.message}` });
    }
  } else if (lang === "python") {
    // 1) print without parentheses (very naive)
    if (/^\s*print\s+[^()]/m.test(code)) {
      issues.push({
        rule: "py3-print",
        message: "Use print() function syntax in Python 3.",
        fix: (src) => src.replace(/^\s*print\s+(.+)$/gm, (m, a) => `print(${a.trim()})`)
      });
    }
    // 2) Tabs instead of spaces
    if (/\t/.test(code)) {
      issues.push({
        rule: "pep8-tabs",
        message: "Use spaces (PEP 8) instead of tabs for indentation.",
        fix: (src) => src.replace(/\t/g, "    ")
      });
    }
  } else if (lang === "html") {
    // 1) Ensure <img> has alt attribute
    const imgNoAlt = /<img(?![^>]*\balt=)[^>]*>/i.test(code);
    if (imgNoAlt) {
      issues.push({
        rule: "img-alt",
        message: "Images should include an alt attribute for accessibility.",
        fix: (src) => src.replace(/<img((?:(?!alt=)[^>])*)>/gi, (m, attrs) => `<img${attrs} alt=\"\">`)
      });
    }
  }
  return issues;
}

function applyAutoFixes(src, issues, lang) {
  let out = src;
  let applied = 0;
  for (const i of issues) {
    if (typeof i.fix === "function") {
      const before = out;
      out = i.fix(out);
      if (out !== before) applied++;
    }
  }
  const summary = applied > 0 ? `${applied} auto-fix(es) applied.` : "No automatic fixes applied.";
  return { newCode: out, summary };
}

function DiffPreview({ before, after }) {
  const rows = useMemo(() => makeDiff(before, after), [before, after]);
  return (
    <div className="border rounded-xl overflow-hidden text-sm">
      <div className="grid grid-cols-2 text-xs bg-slate-100 px-3 py-1 font-medium">
        <div>Before</div>
        <div>After</div>
      </div>
      <div className="grid grid-cols-2 divide-x max-h-72 overflow-auto">
        <pre className="p-3 whitespace-pre-wrap">{before}</pre>
        <pre className="p-3 whitespace-pre-wrap">{after}</pre>
      </div>
    </div>
  );
}

function makeDiff(a, b) {
  // Placeholder; currently we just show side-by-side. You can swap in a real diff lib if desired.
  return [a, b];
}

// --- LLM hook (optional) ---
async function analyzeWithLLM({ language, framework, libraries, goal, code }) {
  // Example only. Wire this to your preferred provider.
  // return fetch('/api/review', { method: 'POST', body: JSON.stringify({language, framework, libraries, goal, code}) }).then(r=>r.json())
  return { issues: [] };
}
