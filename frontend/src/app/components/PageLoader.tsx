/** Small centred spinner shown while a lazy route chunk loads (HydrateFallback). */
export default function PageLoader() {
  return (
    <div
      role="status"
      aria-label="Loading"
      style={{
        minHeight: "60vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#fff",
      }}
    >
      <style>{`@keyframes rd-spin{to{transform:rotate(360deg)}}`}</style>
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          border: "3px solid #0C1B33",
          borderTopColor: "#C9A84C",
          animation: "rd-spin 0.8s linear infinite",
        }}
      />
    </div>
  );
}
