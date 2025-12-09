import { useState, useEffect, useRef, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface WordEntry {
  word: string;
  index: number;
  length: number;
  isCorrect: boolean;
  suggestions: string[];
}

interface SpellcheckResponse {
  status: string;
  errorText: string;
  response_start_index: number;
  response_end_index: number;
  response: WordEntry[];
}

export const SpellcheckEditor = () => {
  const [text, setText] = useState("");
  const [previousText, setPreviousText] = useState("");
  const [errors, setErrors] = useState<WordEntry[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [selectedError, setSelectedError] = useState<WordEntry | null>(null);
  const [apiUrl, setApiUrl] = useState("http://192.192.8.114:8002/api/v1/spellchecker/check");
  const debounceTimer = useRef<NodeJS.Timeout>();
  const editorRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const checkSpelling = useCallback(async (oldText: string, newText: string) => {
    if (!newText.trim()) {
      setErrors([]);
      return;
    }
  // compute where the texts differ early — if no change, skip API call
    const computeChange = (oldStr: string, newStr: string) => {
      let start = 0;
      const minLen = Math.min(oldStr.length, newStr.length);
      while (start < minLen && oldStr[start] === newStr[start]) start++;

      // no change detected
      if (start === oldStr.length && start === newStr.length) {
        return null;
      }

      let oldEnd = oldStr.length - 1;
      let newEnd = newStr.length - 1;
      while (oldEnd >= start && newEnd >= start && oldStr[oldEnd] === newStr[newEnd]) {
        oldEnd--;
        newEnd--;
      }
       const oldLen = Math.max(0, oldEnd - start + 1);
      const newLen = Math.max(0, newEnd - start + 1);
      const delta = newLen - oldLen;

      return { start, oldLen, newLen, delta };
    };

    const change = computeChange(oldText, newText);
    if (!change) {
      // no effective change -> don't call API
      return;
    }


    setIsChecking(true);
    try {
      // Encode text to base64
      const oldTextBase64 = btoa(unescape(encodeURIComponent(oldText)));
      const newTextBase64 = btoa(unescape(encodeURIComponent(newText)));
      
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          oldText: oldTextBase64,
          newText: newTextBase64,
          abriviationsAllowed: false,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to check spelling");
      }

      // ...existing code...
      const data: SpellcheckResponse = await response.json();
      
      if (data.status === "success") {
        // compute where the texts differ so we can shift indexes for existing errors
        const computeChange = (oldStr: string, newStr: string) => {
          let start = 0;
          const minLen = Math.min(oldStr.length, newStr.length);
          while (start < minLen && oldStr[start] === newStr[start]) start++;

          // no change detected
          if (start === oldStr.length && start === newStr.length) {
            return null;
          }

          let oldEnd = oldStr.length - 1;
          let newEnd = newStr.length - 1;
          while (oldEnd >= start && newEnd >= start && oldStr[oldEnd] === newStr[newEnd]) {
            oldEnd--;
            newEnd--;
          }

          const oldLen = Math.max(0, oldEnd - start + 1);
          const newLen = Math.max(0, newEnd - start + 1);
          const delta = newLen - oldLen;

          return { start, oldLen, newLen, delta };
        };

        const change = computeChange(oldText, newText);

        setErrors(prevErrors => {
          // shift existing errors and remove those that overlap the changed region
          const shifted = prevErrors
            .map(e => {
              if (!change) {
                // fallback: if no change detected, keep as-is
                return e;
              }

              const { start, oldLen, delta } = change;
              const errorStart = e.index;
              const errorEnd = e.index + e.length;

              // entirely before change — unchanged
              if (errorEnd <= start) return e;

              // entirely after change — shift by delta
              if (errorStart >= start + oldLen) {
                return { ...e, index: e.index + delta };
              }

              // overlaps changed region — drop (recomputed by API)
              return null;
            })
            .filter(Boolean) as WordEntry[];

          // get new errors from server (they are indexed in newText)
          const newErrors = data.response.filter(w => !w.isCorrect);

          // avoid duplicates: remove any shifted error that exactly matches a new error
          const merged = shifted.filter(se =>
            !newErrors.some(ne =>
              ne.index === se.index && ne.length === se.length && ne.word === se.word
            )
          ).concat(newErrors);

          // sort and return
          return merged.sort((a, b) => a.index - b.index);
        });
      }
      
      

    } catch (error) {
      console.error("Spellcheck error:", error);
      toast({
        title: "Connection Error",
        description: "Unable to connect to spellcheck API. Please check the API URL.",
        variant: "destructive",
      });
    } finally {
      setIsChecking(false);
    }
  }, [apiUrl, toast]);

  useEffect(() => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    debounceTimer.current = setTimeout(() => {
      if (text !== previousText) {
        checkSpelling(previousText, text);
        setPreviousText(text);
      }
    }, 1000); // 1 second debounce

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [text, previousText, checkSpelling]);

const applySuggestion = (error: WordEntry, suggestion: string) => {
  const start = error.index;
  const end = error.index + error.length;

  const newText =
    text.substring(0, start) +
    suggestion +
    text.substring(end);

  // Calculate length difference after replacement
  const lengthDiff = suggestion.length - error.length;

  // Remove corrected error and adjust others' indexes
  setErrors(prevErrors => {
    return prevErrors
      .filter(e => !(e.index === error.index && e.length === error.length && e.word === error.word)) // remove this error
      .map(e => {
        // shift only errors that come AFTER the replaced word
        if (e.index >= end) {
          return { ...e, index: e.index + lengthDiff };
        }
        return e;
      });
  });

  // Update text AFTER updating errors to maintain consistency
  setText(newText);
  setPreviousText(newText);

  setSelectedError(null);

  toast({
    title: "Correction applied",
    description: `"${error.word}" → "${suggestion}"`,
  });
};


  const renderTextWithErrors = () => {
    if (!text) return null;

    const parts: JSX.Element[] = [];
    let lastIndex = 0;

    // Sort errors by index
    const sortedErrors = [...errors].sort((a, b) => a.index - b.index);

    sortedErrors.forEach((error, idx) => {
      // Add text before error
      if (error.index > lastIndex) {
        parts.push(
          <span key={`text-${idx}`}>
            {text.substring(lastIndex, error.index)}
          </span>
        );
      }

      // Add error with underline
      parts.push(
        <Popover key={`error-${idx}`} open={selectedError?.index === error.index && selectedError?.word === error.word} onOpenChange={(open) => {
          if (!open) setSelectedError(null);
        }}>
          <PopoverTrigger asChild>
            <span
              className="relative cursor-pointer inline-block"
              style={{
                textDecoration: 'underline wavy',
                textDecorationColor: 'hsl(var(--error-underline))',
                textUnderlineOffset: '3px',
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSelectedError(error);
              }}
            >
              {text.substring(error.index, error.index + error.length)}
            </span>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-3" align="start">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <AlertCircle className="h-4 w-4 text-destructive" />
                <span>Spelling suggestion</span>
              </div>
              {error.suggestions.length > 0 ? (
                <div className="space-y-1">
                  {error.suggestions.slice(0, 5).map((suggestion, i) => (
                    <Button
                      key={i}
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start font-normal"
                      onClick={() => applySuggestion(error, suggestion)}
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No suggestions available</p>
              )}
            </div>
          </PopoverContent>
        </Popover>
      );

      lastIndex = error.index + error.length;
    });

    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(
        <span key="text-end">
          {text.substring(lastIndex)}
        </span>
      );
    }

    return parts;
  };

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charCount = text.length;

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-foreground">Context-Aware Spellchecker</h1>
          <p className="text-muted-foreground">Intelligent grammar and spelling suggestions powered by LanguageTool</p>
        </div>

        <Card className="p-2">
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="API URL"
            className="w-full px-3 py-2 text-sm border-0 bg-transparent focus:outline-none focus:ring-0"
          />
        </Card>

        <Card className="relative">
          <div className="p-6 space-y-4">
            <div className="relative min-h-[400px]">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Start typing your text here..."
                className="absolute inset-0 w-full h-full p-4 text-lg leading-relaxed resize-none bg-transparent border-0 focus:outline-none text-transparent z-0"
                style={{ caretColor: 'hsl(var(--foreground))' }}
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                onContextMenu={(e) => e.preventDefault()}
              />
              <div
                ref={editorRef}
                className="p-4 text-lg leading-relaxed whitespace-pre-wrap break-words min-h-[400px]"
                style={{ color: 'hsl(var(--editor-text))' }}
              >
                {text ? renderTextWithErrors() : (
                  <span className="text-muted-foreground">Start typing your text here...</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t">
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>{wordCount} words</span>
                <span>{charCount} characters</span>
                {errors.length > 0 && (
                  <Badge variant="destructive" className="gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {errors.length} {errors.length === 1 ? 'error' : 'errors'}
                  </Badge>
                )}
                {!isChecking && errors.length === 0 && text.length > 0 && (
                  <Badge variant="outline" className="gap-1 text-success-text border-success-text">
                    <CheckCircle2 className="h-3 w-3" />
                    No errors
                  </Badge>
                )}
              </div>
              
              {isChecking && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Checking...</span>
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-6 bg-muted/50">
          <h2 className="text-lg font-semibold mb-3">How it works</h2>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2">
              <span className="text-primary">•</span>
              <span>Type naturally - the editor checks your text as you write</span>
            </li>
            <li className="flex gap-2">
              <span className="text-primary">•</span>
              <span>Errors are underlined in red - click them for suggestions</span>
            </li>
            <li className="flex gap-2">
              <span className="text-primary">•</span>
              <span>Only changed paragraphs are analyzed for faster, context-aware checking</span>
            </li>
            <li className="flex gap-2">
              <span className="text-primary">•</span>
              <span>Click any suggestion to instantly apply the correction</span>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
};
