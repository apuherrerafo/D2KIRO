import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { StructuredData } from "./structured-data";

test("serializes JSON-LD without allowing markup to escape the script", () => {
  const result = renderToStaticMarkup(<StructuredData data={{ value: "</script><img src=x>" }} />);
  expect(result).not.toContain("</script><img");
  expect(result).toContain("\\u003c/script>");
  const content = result.match(/^<script[^>]*>(.*)<\/script>$/)?.[1];
  expect(JSON.parse(content ?? "{}").value).toBe("</script><img src=x>");
});
