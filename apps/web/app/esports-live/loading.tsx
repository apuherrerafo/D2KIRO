// Estado de carga propio de ggcopilot LIVE mientras el servidor resuelve la pantalla. Texto visible, no un vacío.
export default function EsportsLiveLoading() {
  return (
    <main className="ap-main ap-main--center" data-testid="esports-live-route-loading" aria-busy="true">
      <p className="ap-loading" role="status">
        Cargando ggcopilot LIVE…
      </p>
    </main>
  );
}
