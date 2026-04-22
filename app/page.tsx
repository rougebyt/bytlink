import Link from 'next/link'
import Image from 'next/image'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'BytLink — The freelancer client portal that just works',
  description:
    'A beautiful dark client portal for freelancers. Share projects, files, and invoices with clients. Accept payments via Stripe or Chapa.',
}

// ── Pricing data ──────────────────────────────────────────────────────────────
const PLANS = [
  {
    name: 'Free',
    price: '$0',
    per: 'forever',
    highlight: false,
    features: [
      '2 clients',
      '5 projects',
      '500 MB storage',
      'Client portal links',
      'Stripe & Chapa payments',
      'Activity log',
    ],
    cta: 'Start for free',
    href: '/signup',
  },
  {
    name: 'Pro',
    price: '$29',
    per: '/ month',
    highlight: true,
    features: [
      'Unlimited clients',
      'Unlimited projects',
      '20 GB storage',
      'Everything in Free',
      'PDF invoice exports',
      'Analytics dashboard',
    ],
    cta: 'Start Pro',
    href: '/signup?plan=pro',
  },
  {
    name: 'Agency',
    price: '$59',
    per: '/ month',
    highlight: false,
    features: [
      'Everything in Pro',
      '100 GB storage',
      'White-label subdomain',
      'Team members (soon)',
      'Priority support',
      'Early access to features',
    ],
    cta: 'Start Agency',
    href: '/signup?plan=agency',
  },
]

// ── Features ──────────────────────────────────────────────────────────────────
const FEATURES = [
  {
    icon: '◈',
    title: 'Client Portal Links',
    desc: 'Generate a shareable link for each client. They see their projects, files, and invoices — no sign-up required.',
  },
  {
    icon: '◎',
    title: 'Kanban Project Board',
    desc: 'Track every project from Todo → Done. Drag statuses, set due dates, and let clients see progress in real time.',
  },
  {
    icon: '✦',
    title: 'Smart Invoice Routing',
    desc: 'Ethiopian clients pay in ETB via Chapa. Everyone else pays via Stripe. The routing is automatic — you just send.',
  },
  {
    icon: '↑',
    title: 'File Delivery',
    desc: 'Upload deliverables to projects. Clients download them directly from their portal. No email attachments.',
  },
  {
    icon: '◉',
    title: 'Revenue Analytics',
    desc: 'See 6 months of revenue per currency, project completion rates, and an activity feed — all in your dashboard.',
  },
  {
    icon: '✎',
    title: 'Built for Freelancers',
    desc: "No bloated CRM. No per-seat pricing. One tool that covers clients, projects, files, and payments — that's it.",
  },
]

// ── Steps ─────────────────────────────────────────────────────────────────────
const STEPS = [
  {
    step: '01',
    title: 'Add your client',
    desc: 'Create a client profile in seconds. Add their name, email, and company.',
  },
  {
    step: '02',
    title: 'Share their portal',
    desc: 'Generate a secure portal link. They can view projects, download files, and pay invoices.',
  },
  {
    step: '03',
    title: 'Get paid',
    desc: 'Create an invoice, copy the payment link, and send it. Stripe or Chapa — your client pays however works for them.',
  },
]

// ── Testimonials ──────────────────────────────────────────────────────────────
const TESTIMONIALS = [
  {
    quote: 'Finally a tool that doesn\'t look like it was designed in 2009. My clients actually compliment the portal.',
    author: 'Selam T.',
    role: 'UI/UX Freelancer, Addis Ababa',
    avatar: 'ST',
  },
  {
    quote: 'The Chapa integration is huge for me. I send ETB invoices to local clients and USD to international ones from the same dashboard.',
    author: 'Dawit M.',
    role: 'Full-Stack Developer',
    avatar: 'DM',
  },
  {
    quote: 'I replaced SuiteDash, a spreadsheet, and 3 email threads with this. Setup took 20 minutes.',
    author: 'Priya K.',
    role: 'Brand Consultant',
    avatar: 'PK',
  },
]

// ── FAQ ───────────────────────────────────────────────────────────────────────
const FAQ = [
  {
    q: 'Do my clients need to sign up?',
    a: 'No. You share a secure portal link with your client. They open it in any browser and see their projects, files, and invoices — no account required.',
  },
  {
    q: 'What payment methods are supported?',
    a: 'Stripe supports most global credit/debit cards and local payment methods. Chapa supports Telebirr, CBE Birr, Amole, Visa/Mastercard, and other Ethiopian methods.',
  },
  {
    q: 'Is there a limit on how many invoices I can send?',
    a: 'No limit on invoices on any plan. Invoices are always unlimited.',
  },
  {
    q: 'Can I upgrade or downgrade my plan?',
    a: 'Yes. You can upgrade or downgrade at any time from Settings → Billing. Changes take effect immediately.',
  },
  {
    q: 'What happens to my data if I cancel?',
    a: 'Your data stays accessible for 30 days after cancellation. You can export everything before your account closes.',
  },
  {
    q: 'Is there a free trial for Pro?',
    a: 'The Free plan gives you a permanent taste of the product. If you decide to upgrade to Pro, there\'s a 14-day money-back guarantee — no questions asked.',
  },
]

export default function LandingPage() {
  return (
    <div style={{ background: 'var(--bg)', color: 'var(--text)', minHeight: '100vh' }}>
      <style>{`
        .landing-nav-link:hover { color: var(--text) !important; }
        .feature-card:hover { border-color: var(--border2) !important; transform: translateY(-2px); }
        .plan-card:hover { transform: translateY(-2px); }
        .faq-item + .faq-item { border-top: 1px solid var(--border); }
        @media (max-width: 768px) {
          .landing-nav-links { display: none !important; }
          .hero-headline { font-size: 36px !important; }
          .hero-sub { font-size: 16px !important; }
          .features-grid { grid-template-columns: 1fr !important; }
          .steps-grid { grid-template-columns: 1fr !important; }
          .pricing-grid { grid-template-columns: 1fr !important; }
          .testimonials-grid { grid-template-columns: 1fr !important; }
          .faq-grid { grid-template-columns: 1fr !important; }
          .hero-cta-row { flex-direction: column !important; align-items: stretch !important; }
          .hero-cta-row > * { text-align: center; }
        }
      `}</style>

      {/* ── Nav ─────────────────────────────────────────────────────────────── */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 50,
        borderBottom: '1px solid var(--border)',
        background: 'rgba(13,15,20,0.85)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}>
        <div style={{
          maxWidth: 1120, margin: '0 auto', padding: '0 24px',
          height: 60, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
            <Image src="/logo-wordmark.png" alt="BytLink" width={120} height={32} style={{ objectFit: 'contain' }} />
          </Link>

          <div className="landing-nav-links" style={{ display: 'flex', gap: 28, alignItems: 'center' }}>
            {[['#features', 'Features'], ['#how-it-works', 'How it works'], ['#pricing', 'Pricing'], ['#faq', 'FAQ']].map(([href, label]) => (
              <a key={href} href={href} className="landing-nav-link" style={{
                fontSize: 13.5, color: 'var(--muted)', textDecoration: 'none', transition: 'color 0.15s',
              }}>{label}</a>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Link href="/login" style={{
              fontSize: 13.5, color: 'var(--muted)', textDecoration: 'none',
              padding: '7px 16px', borderRadius: 'var(--r)',
              border: '1px solid var(--border2)',
            }}>
              Sign in
            </Link>
            <Link href="/signup" style={{
              fontSize: 13.5, fontWeight: 600, color: '#000',
              background: 'var(--cyan)', textDecoration: 'none',
              padding: '7px 16px', borderRadius: 'var(--r)',
            }}>
              Get started free
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────────────────────── */}
      <section style={{ textAlign: 'center', padding: '100px 24px 80px' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: 'var(--cyan-dim, rgba(0,212,170,0.1))',
          border: '1px solid rgba(0,212,170,0.25)',
          borderRadius: 20, padding: '5px 14px',
          fontSize: 12, fontWeight: 600, color: 'var(--cyan)',
          marginBottom: 28,
          letterSpacing: 0.5, textTransform: 'uppercase',
        }}>
          ✦ Now live — free to try
        </div>

        <h1 className="hero-headline" style={{
          fontSize: 56, fontWeight: 800, lineHeight: 1.1,
          color: 'var(--text)', maxWidth: 760, margin: '0 auto 22px',
          letterSpacing: -1.5,
        }}>
          The client portal that<br />
          <span style={{
            background: 'linear-gradient(135deg, var(--cyan) 0%, #4e8df0 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            makes you look pro
          </span>
        </h1>

        <p className="hero-sub" style={{
          fontSize: 18, color: 'var(--muted)', maxWidth: 560, margin: '0 auto 40px',
          lineHeight: 1.7,
        }}>
          Manage clients, projects, files, and invoices in one dark, beautiful dashboard.
          Share a portal link — clients see everything without signing up.
        </p>

        <div className="hero-cta-row" style={{
          display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center',
          flexWrap: 'wrap',
        }}>
          <Link href="/signup" style={{
            display: 'inline-block',
            background: 'var(--cyan)', color: '#000',
            fontWeight: 700, fontSize: 15, textDecoration: 'none',
            padding: '13px 30px', borderRadius: 'var(--r)',
          }}>
            Start for free — no card needed
          </Link>
          <a href="#how-it-works" style={{
            display: 'inline-block',
            color: 'var(--muted)', fontSize: 14, textDecoration: 'none',
            padding: '13px 20px',
          }}>
            See how it works →
          </a>
        </div>

        <p style={{ fontSize: 12, color: 'var(--muted2)', marginTop: 20 }}>
          Free plan · no credit card · setup in 5 minutes
        </p>
      </section>

      {/* ── Feature screenshot mock ──────────────────────────────────────────── */}
      <section style={{ padding: '0 24px 80px', maxWidth: 960, margin: '0 auto' }}>
        <div style={{
          background: 'var(--bg2)',
          border: '1px solid var(--border2)',
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: '0 40px 100px rgba(0,0,0,0.5)',
        }}>
          {/* Fake browser chrome */}
          <div style={{
            background: 'var(--bg3)', borderBottom: '1px solid var(--border)',
            padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#e05c5c' }} />
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#f5a623' }} />
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#52d68a' }} />
            <div style={{
              flex: 1, background: 'var(--bg4)', borderRadius: 6, height: 24,
              margin: '0 12px', display: 'flex', alignItems: 'center', paddingLeft: 12,
            }}>
              <span style={{ fontSize: 11, color: 'var(--muted2)' }}>app.clientportal.io/dashboard</span>
            </div>
          </div>
          {/* Dashboard preview */}
          <div style={{ padding: 24 }}>
            {/* Stat row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
              {[['Total Clients','12'],['Active Projects','8'],['Unpaid','$4,200'],['Earned','$28,400']].map(([l,v]) => (
                <div key={l} style={{
                  background: 'var(--bg3)', border: '1px solid var(--border)',
                  borderRadius: 10, padding: '14px 16px',
                }}>
                  <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>{l}</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>{v}</div>
                </div>
              ))}
            </div>
            {/* Chart placeholder */}
            <div style={{
              background: 'var(--bg3)', border: '1px solid var(--border)',
              borderRadius: 10, height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center',
              gap: 6,
            }}>
              {[40,65,45,80,55,90].map((h, i) => (
                <div key={i} style={{
                  width: 28, height: h, borderRadius: 4,
                  background: i === 5 ? 'var(--cyan)' : 'var(--bg4)',
                  transition: 'height 0.3s',
                }} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ────────────────────────────────────────────────────────── */}
      <section id="features" style={{ padding: '80px 24px', maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <h2 style={{ fontSize: 36, fontWeight: 700, color: 'var(--text)', marginBottom: 14, letterSpacing: -0.5 }}>
            Everything a freelancer needs
          </h2>
          <p style={{ fontSize: 16, color: 'var(--muted)', maxWidth: 500, margin: '0 auto' }}>
            No bloat. No learning curve. The tools you actually use, in one place.
          </p>
        </div>

        <div className="features-grid" style={{
          display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16,
        }}>
          {FEATURES.map(f => (
            <div key={f.title} className="feature-card" style={{
              background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: 'var(--r2)', padding: 24,
              transition: 'border-color 0.2s, transform 0.2s',
            }}>
              <div style={{
                fontSize: 22, color: 'var(--cyan)', marginBottom: 14,
                width: 40, height: 40,
                background: 'rgba(0,212,170,0.1)',
                border: '1px solid rgba(0,212,170,0.2)',
                borderRadius: 10,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {f.icon}
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>
                {f.title}
              </h3>
              <p style={{ fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.65 }}>
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ────────────────────────────────────────────────────── */}
      <section id="how-it-works" style={{
        padding: '80px 24px',
        background: 'var(--bg2)',
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ maxWidth: 1120, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 56 }}>
            <h2 style={{ fontSize: 36, fontWeight: 700, color: 'var(--text)', marginBottom: 14, letterSpacing: -0.5 }}>
              Up and running in minutes
            </h2>
            <p style={{ fontSize: 16, color: 'var(--muted)', maxWidth: 460, margin: '0 auto' }}>
              Three steps. No complex setup. Start impressing clients today.
            </p>
          </div>

          <div className="steps-grid" style={{
            display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 24,
          }}>
            {STEPS.map((s, i) => (
              <div key={s.step} style={{ position: 'relative' }}>
                {i < STEPS.length - 1 && (
                  <div style={{
                    position: 'absolute', top: 24, left: 'calc(50% + 32px)',
                    width: 'calc(100% - 64px)', height: 1,
                    background: 'linear-gradient(to right, var(--border2), transparent)',
                  }} className="hide-mobile" />
                )}
                <div style={{ textAlign: 'center', padding: '0 16px' }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: '50%',
                    background: 'var(--cyan)', color: '#000',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 15, fontWeight: 800, marginBottom: 20,
                  }}>
                    {s.step}
                  </div>
                  <h3 style={{ fontSize: 17, fontWeight: 600, color: 'var(--text)', marginBottom: 10 }}>
                    {s.title}
                  </h3>
                  <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.65 }}>
                    {s.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ─────────────────────────────────────────────────────────── */}
      <section id="pricing" style={{ padding: '80px 24px', maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <h2 style={{ fontSize: 36, fontWeight: 700, color: 'var(--text)', marginBottom: 14, letterSpacing: -0.5 }}>
            Simple, honest pricing
          </h2>
          <p style={{ fontSize: 16, color: 'var(--muted)', maxWidth: 460, margin: '0 auto' }}>
            Start free. Upgrade when you&apos;re ready. Cancel anytime.
          </p>
        </div>

        <div className="pricing-grid" style={{
          display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, alignItems: 'start',
        }}>
          {PLANS.map(plan => (
            <div key={plan.name} className="plan-card" style={{
              background: plan.highlight ? 'var(--bg2)' : 'var(--bg2)',
              border: plan.highlight ? '2px solid var(--cyan)' : '1px solid var(--border)',
              borderRadius: 14, padding: 28,
              position: 'relative',
              transition: 'transform 0.2s',
              ...(plan.highlight ? { boxShadow: '0 0 40px rgba(0,212,170,0.1)' } : {}),
            }}>
              {plan.highlight && (
                <div style={{
                  position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)',
                  background: 'var(--cyan)', color: '#000',
                  fontSize: 11, fontWeight: 700, letterSpacing: 0.5,
                  padding: '3px 12px', borderRadius: 20,
                  textTransform: 'uppercase',
                }}>
                  Most Popular
                </div>
              )}

              <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)', marginBottom: 6 }}>
                {plan.name}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 22 }}>
                <span style={{ fontSize: 36, fontWeight: 800, color: plan.highlight ? 'var(--cyan)' : 'var(--text)' }}>
                  {plan.price}
                </span>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>{plan.per}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginBottom: 24 }}>
                {plan.features.map(f => (
                  <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13.5, color: 'var(--muted)' }}>
                    <span style={{ color: 'var(--cyan)', fontSize: 12, flexShrink: 0 }}>✓</span>
                    {f}
                  </div>
                ))}
              </div>

              <Link href={plan.href} style={{
                display: 'block', textAlign: 'center', textDecoration: 'none',
                background: plan.highlight ? 'var(--cyan)' : 'var(--bg3)',
                color: plan.highlight ? '#000' : 'var(--text)',
                border: plan.highlight ? 'none' : '1px solid var(--border2)',
                fontWeight: 600, fontSize: 14,
                padding: '11px 0', borderRadius: 'var(--r)',
              }}>
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>

        <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--muted2)', marginTop: 28 }}>
          Ethiopian users: pricing is available in ETB via Chapa. Equivalent rate applied at signup.
        </p>
      </section>

      {/* ── Testimonials ────────────────────────────────────────────────────── */}
      <section style={{
        padding: '80px 24px',
        background: 'var(--bg2)',
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ maxWidth: 1120, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <h2 style={{ fontSize: 32, fontWeight: 700, color: 'var(--text)', letterSpacing: -0.5 }}>
              Loved by freelancers
            </h2>
          </div>
          <div className="testimonials-grid" style={{
            display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16,
          }}>
            {TESTIMONIALS.map(t => (
              <div key={t.author} style={{
                background: 'var(--bg3)', border: '1px solid var(--border)',
                borderRadius: 'var(--r2)', padding: 22,
              }}>
                <p style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.65, marginBottom: 18 }}>
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: '50%',
                    background: 'var(--cyan)', color: '#000',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, fontWeight: 700, flexShrink: 0,
                  }}>
                    {t.avatar}
                  </div>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}>{t.author}</div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────────────────────── */}
      <section id="faq" style={{ padding: '80px 24px', maxWidth: 840, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2 style={{ fontSize: 32, fontWeight: 700, color: 'var(--text)', letterSpacing: -0.5 }}>
            Frequently asked questions
          </h2>
        </div>

        <div className="faq-grid" style={{
          background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, overflow: 'hidden',
        }}>
          {FAQ.map((item, i) => (
            <div key={item.q} className="faq-item" style={{ padding: '20px 24px' }}>
              <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>
                {item.q}
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.65, margin: 0 }}>
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────────────────────────── */}
      <section style={{
        padding: '80px 24px 100px', textAlign: 'center',
        borderTop: '1px solid var(--border)',
      }}>
        <h2 style={{
          fontSize: 40, fontWeight: 800, color: 'var(--text)',
          maxWidth: 600, margin: '0 auto 18px', lineHeight: 1.15, letterSpacing: -1,
        }}>
          Stop losing time to admin.<br />Start looking professional.
        </h2>
        <p style={{ fontSize: 16, color: 'var(--muted)', marginBottom: 36 }}>
          Free to start. No credit card required.
        </p>
        <Link href="/signup" style={{
          display: 'inline-block',
          background: 'var(--cyan)', color: '#000',
          fontWeight: 700, fontSize: 16, textDecoration: 'none',
          padding: '14px 36px', borderRadius: 'var(--r)',
        }}>
          Create your free account →
        </Link>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────────────── */}
      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '32px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 16,
        maxWidth: 1120, margin: '0 auto',
      }}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
          <Image src="/logo-wordmark.png" alt="BytLink" width={100} height={28} style={{ objectFit: 'contain' }} />
        </Link>
        <div style={{ display: 'flex', gap: 24 }}>
          {[['#pricing', 'Pricing'], ['/login', 'Sign in'], ['/signup', 'Sign up']].map(([href, label]) => (
            <a key={href} href={href} style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'none' }}>
              {label}
            </a>
          ))}
        </div>
        <div style={{ fontSize: 12, color: 'var(--muted2)' }}>
          © {new Date().getFullYear()} BytLink. Built by a freelancer, for freelancers.
        </div>
      </footer>
    </div>
  )
}