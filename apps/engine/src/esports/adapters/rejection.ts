// Motivo de rechazo de un dato del proveedor. Sólo lleva un código cerrado y una ruta construida con nombres de campo
// conocidos e índices: nunca valores recibidos, cuerpos, URLs ni identificadores de cuenta.
export type RejectionCode =
  | "invalid_json"
  | "invalid_shape"
  | "missing_games"
  | "invalid_record"
  | "invalid_id"
  | "duplicate_id"
  | "invalid_hero_id"
  | "invalid_team_index"
  | "invalid_number"
  | "invalid_text"
  | "invalid_boolean"
  | "invalid_timestamp"
  | "invalid_url"
  | "invalid_tier"
  | "inconsistent_reference"
  | "unsupported_opponent";

export interface Rejection {
  readonly code: RejectionCode;
  readonly path: string;
}

export type Reject = (code: RejectionCode, path: string) => void;
