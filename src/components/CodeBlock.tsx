import { useMemo, useState } from "react";
import hljs from "highlight.js";
import { Check, Copy } from "lucide-react";

interface CodeBlockProps {
  className?: string;
  code: string;
}

export function CodeBlock({ className, code }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const rawLang = className?.match(/language-([\w+-]+)/)?.[1] ?? "";
  const cleanCode = code.replace(/\n$/, "");

  const { html, label } = useMemo(() => {
    const requested = rawLang.toLowerCase();
    try {
      if (requested && hljs.getLanguage(requested)) {
        return {
          html: hljs.highlight(cleanCode, { language: requested }).value,
          label: requested,
        };
      }
      const auto = hljs.highlightAuto(cleanCode);
      return {
        html: auto.value,
        label: rawLang || auto.language || "code",
      };
    } catch {
      return { html: "", label: rawLang || "code" };
    }
  }, [cleanCode, rawLang]);

  async function handleCopy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(cleanCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="study-code-surface my-3.5 overflow-hidden rounded-xl border">
      <div className="study-code-header flex items-center justify-between border-b px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300">
        <span className="font-mono font-medium lowercase">{label}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-300/60 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-indigo-500 active:scale-[0.98] dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white whitespace-nowrap shrink-0"
          aria-label={copied ? "Code copied" : "Copy code"}
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span className="text-emerald-700 dark:text-emerald-400">
                Copied
              </span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 text-[0.86rem] leading-relaxed">
        {html ? (
          <code
            className="hljs font-mono"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <code className="font-mono">{cleanCode}</code>
        )}
      </pre>
    </div>
  );
}
