import { useEffect, useState } from "react";
import { formatXml, getContentFormat } from "@/util/xml";

/** Formats JSON, XML and HTML payloads for the Pretty view. */
export function usePrettyContent(decoded: string, contentType?: string) {
  const format = getContentFormat(contentType, decoded);
  const [pretty, setPretty] = useState<string | null>(null);
  const [language, setLanguage] = useState("json");
  const [isFormatting, setIsFormatting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setIsFormatting(true);
      try {
        let next: string | null = null;
        if (format === "json") {
          next = JSON.stringify(JSON.parse(decoded), null, 2);
        } else if (format === "xml" || format === "html") {
          next = await formatXml(decoded);
        }
        if (!cancelled) {
          setPretty(next);
          if (format !== "unknown") setLanguage(format);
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
