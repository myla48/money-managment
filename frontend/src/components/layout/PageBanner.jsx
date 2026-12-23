export function PageBanner({
  imageUrl,
  eyebrow,
  title,
  subtitle,
  headingId,
  action,
}) {
  return (
    <section
      className="dashboard-banner"
      style={{ backgroundImage: `url('${imageUrl}')` }}
      aria-labelledby={headingId}
    >
      <div className="dashboard-banner-overlay" aria-hidden="true" />
      <div className="dashboard-banner-content">
        <div>
          {eyebrow && <p className="dashboard-date">{eyebrow}</p>}
          <h1 id={headingId} className="dashboard-welcome">
            {title}
          </h1>
          {subtitle && <p className="dashboard-subtitle">{subtitle}</p>}
        </div>
        {action}
      </div>
    </section>
  );
}
