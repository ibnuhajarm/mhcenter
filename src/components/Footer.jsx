export default function Footer({ className = "" }) {
  return (
    <footer
      className={`py-6 px-4 text-center text-xs font-medium tracking-tight ${className}`}
      data-testid="app-footer"
    >
      <p>© 2026 Mayora United Home - All Rights Reserved | Created by Ibnu.</p>
    </footer>
  );
}
