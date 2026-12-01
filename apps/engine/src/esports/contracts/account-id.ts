// Identificador de cuenta de un jugador: dato personal que sólo puede vivir en memoria. Es opaco a propósito: el
// valor está en un campo privado, así que no aparece al serializar, registrar, interpolar, enumerar ni clonar la
// entidad que lo contiene. Se compara con `equals`; `reveal` es la única salida y es siempre deliberada (identificar
// partidas). No es una frontera contra código hostil: impide la fuga accidental.
const REDACTED = "[account_id]";
const DIGITS = /^[1-9]\d*$/;

export class AccountId {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static from(value: string): AccountId {
    // El mensaje no cita el valor recibido.
    if (typeof value !== "string" || !DIGITS.test(value)) {
      throw new Error("AccountId: se esperaba un identificador numérico positivo");
    }
    return new AccountId(value);
  }

  equals(other: AccountId): boolean {
    return other.#value === this.#value;
  }

  reveal(): string {
    return this.#value;
  }

  // En JSON el campo desaparece.
  toJSON(): undefined {
    return undefined;
  }

  toString(): string {
    return REDACTED;
  }

  [Symbol.for("nodejs.util.inspect.custom")](): string {
    return REDACTED;
  }
}
