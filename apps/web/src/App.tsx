import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'

function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link to="/" className="text-xl font-semibold tracking-tight text-navy">College Finder Nepal</Link>
          <nav className="flex gap-5 text-sm font-medium text-slate-600">
            <Link to="/colleges" className="hover:text-royal">Explore colleges</Link>
            <Link to="/login" className="hover:text-royal">Sign in</Link>
          </nav>
        </div>
      </header>
      <main><Outlet /></main>
    </div>
  )
}

function Home() {
  return <section className="mx-auto max-w-6xl px-6 py-24"><p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-royal">A clearer path to higher education</p><h1 className="max-w-3xl text-5xl font-semibold leading-tight text-navy">Find the right college in Nepal with confidence.</h1><p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">A trusted foundation for comparing colleges, understanding programs, and planning your next academic step.</p><Link to="/colleges" className="mt-8 inline-block rounded-md bg-navy px-6 py-3 font-medium text-white hover:bg-royal">Explore colleges</Link></section>
}

function Colleges() { return <Page title="Explore colleges" text="The college directory will be connected to the API in the next development phase." /> }
function Login() { return <Page title="Student portal" text="Authentication and portal workflows are reserved for the next development phase." /> }
function Page({ title, text }: { title: string; text: string }) { return <section className="mx-auto max-w-4xl px-6 py-20"><h1 className="text-4xl font-semibold text-navy">{title}</h1><p className="mt-4 text-lg text-slate-600">{text}</p></section> }

export default function App() {
  return <Routes><Route element={<Layout />}><Route path="/" element={<Home />} /><Route path="/colleges" element={<Colleges />} /><Route path="/login" element={<Login />} /><Route path="*" element={<Navigate to="/" replace />} /></Route></Routes>
}
