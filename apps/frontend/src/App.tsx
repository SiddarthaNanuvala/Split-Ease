const features = [
  { icon: '✳', title: 'One shared space', text: 'Bring everyone and every expense into a single group.' },
  { icon: '↗', title: 'Fair by design', text: 'Split costs equally or choose exactly who owes what.' },
  { icon: '◎', title: 'Settle the simple way', text: 'See clear balances and a smaller list of payments.' }
];

export default function App() {
  return (
    <main className="page-shell">
      <nav className="topbar" aria-label="Main navigation">
        <a className="brand" href="/" aria-label="SplitEase home">
          <span className="brand-mark">s</span>
          <span>split<span className="brand-light">ease</span></span>
        </a>
        <a className="nav-link" href="#how-it-works">How it works <span aria-hidden="true">↗</span></a>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="status-dot" /> LESS MATH, MORE MEMORIES</div>
          <h1>Good times.<br /><span>Clear tabs.</span></h1>
          <p className="intro">Shared expenses shouldn’t be the hard part. Keep the group in sync, know where you stand, and settle up without the awkwardness.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#get-started">Get started <span aria-hidden="true">→</span></a>
            <a className="text-action" href="#how-it-works">See how it works</a>
          </div>
          <div className="social-proof"><div className="avatars"><span>J</span><span>M</span><span>A</span><span>+</span></div><span>Made for plans with your people</span></div>
        </div>

        <div className="visual" aria-label="Example shared trip expense balance">
          <div className="blob blob-one" /><div className="blob blob-two" />
          <div className="expense-card">
            <div className="card-top"><div><span className="label">YOUR WEEKEND</span><h2>Cabin crew <span className="emoji">🏕️</span></h2></div><button className="more" aria-label="More options">···</button></div>
            <div className="trip-row"><div className="trip-icon">↗</div><div><strong>Lake weekend</strong><small>4 friends · 12 expenses</small></div><span className="trip-arrow">↗</span></div>
            <div className="balance-title"><span>YOUR BALANCE</span><span className="positive">ALL SETTLED</span></div>
            <div className="balance">$0.00</div>
            <div className="divider" />
            <div className="person-row"><div className="avatar avatar-peach">J</div><div className="person-info"><strong>Jamie paid</strong><small>Groceries · yesterday</small></div><span className="amount">+$48.00</span></div>
            <div className="person-row"><div className="avatar avatar-blue">M</div><div className="person-info"><strong>You paid</strong><small>Cabin · yesterday</small></div><span className="amount">−$48.00</span></div>
          </div>
          <div className="floating-note"><span className="check">✓</span><span><strong>Everyone’s even</strong><small>Nice and easy.</small></span></div>
          <div className="sparkle sparkle-a">✳</div><div className="sparkle sparkle-b">✦</div>
        </div>
      </section>

      <section className="feature-section" id="how-it-works">
        <div className="section-heading"><span className="eyebrow">A LITTLE LESS “WHO OWES WHAT?”</span><h2>Make room for the good stuff.</h2></div>
        <div className="feature-grid">{features.map((feature) => <article className="feature" key={feature.title}><div className="feature-icon">{feature.icon}</div><h3>{feature.title}</h3><p>{feature.text}</p></article>)}</div>
      </section>
      <footer id="get-started"><span>SplitEase</span><span>Shared costs. Sorted.</span></footer>
    </main>
  );
}
