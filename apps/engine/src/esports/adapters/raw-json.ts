// Lectura de JSON crudo sin perder enteros de 64 bits: todo literal ENTERO fuera del rango seguro se entrega como
// string con sus dígitos exactos. El resto se interpreta como con JSON.parse (con claves duplicadas gana la última,
// F07: ningún adaptador depende de ellas).
export type RawJson = { readonly ok: true; readonly value: unknown } | { readonly ok: false };

// Un string completo (con sus escapes) o un literal numérico. Al consumir los strings enteros, los dígitos que
// contienen nunca se interpretan como números.
const STRING_OR_NUMBER = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
const INTEGER = /^-?\d+$/;

function quoteUnsafeInteger(token: string): string {
  if (!INTEGER.test(token) || Number.isSafeInteger(Number(token))) return token;
  return `"${token}"`;
}

export function parseRawJson(text: string): RawJson {
  try {
    // Primero se valida el texto original: la reescritura nunca puede volver válido un documento que no lo era.
    JSON.parse(text);
    return { ok: true, value: JSON.parse(text.replace(STRING_OR_NUMBER, quoteUnsafeInteger)) as unknown };
  } catch {
    // El mensaje del parser cita el cuerpo recibido: se descarta a propósito.
    return { ok: false };
  }
}
