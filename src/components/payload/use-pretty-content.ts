import { useEffect, useState } from "react";
import { formatXml, getContentFormat } from "@/util/xml";

export type PrettyLanguage = "json" | "xml" | "html";

/** Formats JSON, XML and HTML bodies for the Pretty view. */
export function usePrettyContent(decoded: string, contentType?: string) {
  const [pretty, setPretty] = useState<string | null>(null);
  const [language, setLanguage] = useState<PrettyLanguage>("json");
  const [isFormatting, setIsFormatting] = useState(false);
  const format = getContentFormat(contentType, decoded);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setIsFormatting(true);
      try {
        let result: string | null = null;
        let lang: PrettyLanguage = "json";
        if (format === "json") {
          result = JSON.stringify(JSON.parse(decoded), null, 2);
        } else if (format === "xml" || format === "html") {
          result = await formatXml(decoded);
          lang = format;
        }
        if (!cancelled) {
          setPretty(result);
          setLanguage(lang);
        }
      } catch {
        if (!cancelled) setPretty(null);
      } finally {
        if (!cancelled) setIsFormatting(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [decoded, format]);

  return { pretty, language, isFormatting };
}
