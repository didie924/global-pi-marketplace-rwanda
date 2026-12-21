import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ClerkProvider, SignIn, SignUp, useAuth, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import {
  useCreateProduct,
  useGetMarketplaceSummary,
  useGetProduct,
  useGetProducts,
  useGetSeller,
  useHealthCheck,
  getGetMarketplaceSummaryQueryKey,
  getGetProductsQueryKey,
} from '@workspace/api-client-react';
import type { Product, ProductInput, ProductCategory } from '@workspace/api-client-react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, ChevronDown,
  CircleHelp, Globe2, Grid2X2, House, Laptop, ListFilter, LoaderCircle, Mail,
  MapPin, Menu, PackagePlus, Search, ShieldCheck, Sparkles, Tag,
} from 'lucide-react';
import { Link, Redirect, Route, Router as WouterRouter, Switch, useLocation, useParams } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const queryClient = new QueryClient();
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

function stripBase(path: string) {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#246b53',
    colorForeground: '#203a3d',
    colorMutedForeground: '#657879',
    colorDanger: '#b3423d',
    colorBackground: '#fffdf8',
    colorInput: '#fffdf8',
    colorInputForeground: '#203a3d',
    colorNeutral: '#203a3d',
    fontFamily: 'DM Sans',
    borderRadius: '12px',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#fffdf8] rounded-[24px] w-[440px] max-w-full overflow-hidden border border-[#e2ddd1]',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#203a3d] font-bold',
    headerSubtitle: 'text-[#657879]',
    socialButtonsBlockButtonText: 'text-[#203a3d] font-semibold',
    formFieldLabel: 'text-[#203a3d] font-semibold',
    footerActionLink: 'text-[#246b53] font-semibold',
    footerActionText: 'text-[#657879]',
    dividerText: 'text-[#657879]',
    identityPreviewEditButton: 'text-[#246b53]',
    formFieldSuccessText: 'text-[#246b53]',
    alertText: 'text-[#203a3d]',
    logoBox: 'mb-3',
    logoImage: 'max-h-10',
    socialButtonsBlockButton: 'border-[#e2ddd1] bg-white hover:bg-[#f7f4ed]',
    formButtonPrimary: 'bg-[#246b53] hover:bg-[#1b5944] text-white font-semibold',
    formFieldInput: 'border-[#d8d1c4] bg-[#fffdf8] text-[#203a3d]',
    footerAction: 'text-[#657879]',
    dividerLine: 'bg-[#e2ddd1]',
    alert: 'border-[#e2ddd1]',
    otpCodeFieldInput: 'border-[#d8d1c4] bg-[#fffdf8]',
    formFieldRow: 'mb-4',
    main: 'text-[#203a3d]',
  },
};

const categoryItems: { key: ProductCategory | 'all'; label: string; icon: typeof Grid2X2 }[] = [
  { key: 'all', label: 'Everything', icon: Grid2X2 },
  { key: 'cars', label: 'Cars', icon: ArrowRight },
  { key: 'electronics', label: 'Electronics', icon: Laptop },
  { key: 'real-estate', label: 'Real estate', icon: House },
  { key: 'fashion', label: 'Fashion', icon: Tag },
  { key: 'home-living', label: 'Home & living', icon: House },
  { key: 'sports-outdoors', label: 'Sports & outdoors', icon: ArrowUpRight },
  { key: 'other', label: 'Other finds', icon: Sparkles },
];

const imageByCategory: Record<ProductCategory, string> = {
  cars: '/images/electric-sedan.jpg',
  electronics: '/images/laptop.jpg',
  'real-estate': '/images/apartment.jpg',
  fashion: '/images/jacket.jpg',
  'home-living': '/images/side-table.jpg',
  'sports-outdoors': '/images/headphones.jpg',
  other: '/images/headphones.jpg',
};

const money = (amount: number) => new Intl.NumberFormat('en', { maximumFractionDigits: 2 }).format(amount);
const categoryName = (value: string) => categoryItems.find((item) => item.key === value)?.label || value;

function SiteHeader() {
  const { isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="topline"><span><Globe2 size={13} /> A marketplace without borders</span><span>Discover locally. Connect globally.</span></div>
      <div className="nav-wrap">
        <Link href="/" className="brand" aria-label="Global Pi Marketplace International home">
          <span className="brand-mark">π</span><span className="brand-copy">GLOBAL PI<span>MARKETPLACE</span></span>
        </Link>
        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          <Link href="/" onClick={() => setMenuOpen(false)}>Explore</Link>
          <a href="#categories" onClick={() => setMenuOpen(false)}>Categories</a>
          {isSignedIn && <Link href="/marketplace" onClick={() => setMenuOpen(false)}>My market</Link>}
          <Link href="/my-products" className="text-button" onClick={() => setMenuOpen(false)}>My Products</Link>
        {isSignedIn && <Link href="/my-profile" className="text-button" onClick={() => setMenuOpen(false)}>Seller Profile</Link>}
        {isSignedIn && <Link href="/my-orders" className="text-button" onClick={() => setMenuOpen(false)}>My Orders</Link>}
        {isSignedIn && <Link href="/seller-orders" className="text-button" onClick={() => setMenuOpen(false)}>Seller Orders</Link>}
      <Link href="/list-product" className="nav-sell" onClick={() => setMenuOpen(false)}><PackagePlus size={16} /> Sell an item</Link>
        </nav>
        <div className="nav-account">
          {isSignedIn ? <button className="text-button" onClick={() => signOut({ redirectUrl: basePath || '/' })}>Sign out</button> : <><Link className="text-button" href="/sign-in">Sign in</Link><Link className="small-cta" href="/sign-up">Join free <ArrowRight size={14} /></Link></>}
        </div>
        <button className="mobile-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((open) => !open)}><Menu size={21} /></button>
      </div>
    </header>
  );
}


function GpmAiAssistant() {
  const { isSignedIn } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{role:string;text:string}[]>([]);
  const [loading, setLoading] = useState(false);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const message = input.trim();
    if (!message || loading) return;
    if (!isSignedIn) {
      setMessages(old => [...old, {role:"ai", text:"Please sign in to use GPM AI Assistant."}]);
      return;
    }
    setMessages(old => [...old, {role:"user", text:message}]);
    setInput("");
    setLoading(true);
    try {
      const r = await fetch("/api/ai/chat", {
        method:"POST",
        credentials:"include",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({message})
      });
      const d = await r.json();
      setMessages(old => [...old, {role:"ai",text:r.ok ? d.reply : (d.error || "AI is unavailable. Try again.")}]);
    } catch {
      setMessages(old => [...old, {role:"ai",text:"Connection problem. Please try again."}]);
    } finally {
      setLoading(false);
    }
  }

  return <div style={{position:"fixed",right:18,bottom:18,zIndex:9999,fontFamily:"inherit"}}>
    {open && <div style={{width:"min(350px, calc(100vw - 36px))",height:420,background:"#fff",color:"#222",border:"1px solid #ddd",borderRadius:14,boxShadow:"0 5px 25px #0003",display:"flex",flexDirection:"column",overflow:"hidden",marginBottom:10}}>
      <div style={{padding:14,background:"#246b53",color:"#fff",fontWeight:700}}>GPM AI Assistant</div>
      <div style={{padding:12,flex:1,overflowY:"auto",fontSize:14}}>
        {messages.length === 0 && <p>Muraho! Ndi GPM Assistant. Nagufasha iki uyu munsi?</p>}
        {messages.map((m,i) => <div key={i} style={{padding:9,marginBottom:8,borderRadius:9,background:m.role==="user"?"#e8f2ed":"#f1f1f1",whiteSpace:"pre-wrap"}}><b>{m.role==="user"?"You":"GPM AI"}:</b> {m.text}</div>)}
        {loading && <p>GPM AI iratekereza...</p>}
      </div>
      <form onSubmit={send} style={{display:"flex",gap:6,padding:10,borderTop:"1px solid #ddd"}}>
        <input value={input} onChange={e=>setInput(e.target.value)} placeholder="Andika ubutumwa..." style={{flex:1,minWidth:0,padding:10,border:"1px solid #ccc",borderRadius:8}} />
        <button disabled={loading || !input.trim()} type="submit">Send</button>
      </form>
    </div>}
    <button onClick={()=>setOpen(!open)} style={{float:"right",border:0,borderRadius:30,padding:"13px 18px",background:"#246b53",color:"#fff",fontWeight:700,boxShadow:"0 3px 12px #0003",cursor:"pointer"}}>{open?"Close":"✨ GPM AI"}</button>
  </div>;
}

function PageShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}><div className="app-shell"><SiteHeader />{children}<GpmAiAssistant /><SiteFooter /></div></ErrorBoundary>;
}

function SiteFooter() {
  return <footer className="site-footer"><Link href="/" className="footer-brand"><span className="brand-mark">π</span> GLOBAL PI MARKETPLACE INTERNATIONAL</Link><span>People, places, and good finds — connected by Pi.</span><span className="footer-note">Pi is the asking currency. No checkout or payment processing.</span></footer>;
}

function Price({ product }: { product: Product }) {
  return <div className="price-block"><strong>{money(product.pricePi)} <span>π</span></strong>{product.communityGcvPriceUsd != null && <small>Community reference: ${money(product.communityGcvPriceUsd)} USD <i>Not an official Pi price</i></small>}</div>;
}

function ProductCard({ product }: { product: Product }) {
  return <article className="product-card" data-testid={`card-product-${product.id}`}>
    <Link href={`/products/${product.id}`} className="product-photo">
      <img src={product.imageUrl || imageByCategory[product.category]} alt={product.title} loading="lazy" onError={(event) => { event.currentTarget.src = imageByCategory[product.category]; }} />
      {product.isFeatured && <span className="featured-flag"><Sparkles size={12} /> PICK OF THE DAY</span>}
    </Link>
    <div className="product-info">
      <span className="product-category">{categoryName(product.category)} <span>·</span> {product.condition || 'Pre-loved'}</span>
      <Link href={`/products/${product.id}`} className="product-title">{product.title}</Link>
      <span className="product-location"><MapPin size={13} />{product.location}</span>
      <Price product={product} />
      <Link href={`/sellers/${product.sellerId}`} className="seller-byline"><span className="seller-initial">{product.sellerName.slice(0, 1).toUpperCase()}</span><span>From <b>{product.sellerName}</b> <span className="country">· {product.sellerCountry}</span></span></Link>
    </div>
  </article>;
}

function ProductGrid({ products, loading, error, onRetry }: { products?: Product[]; loading: boolean; error: boolean; onRetry: () => void }) {
  if (loading) return <div className="product-grid" aria-label="Loading listings">{[0, 1, 2, 3].map((item) => <div className="product-skeleton" key={item}><div className="skeleton-image" /><div className="skeleton-line" /><div className="skeleton-line short" /><div className="skeleton-line price-skeleton" /></div>)}</div>;
  if (error) return <div className="state-panel"><CircleHelp size={24} /><h3>We couldn’t load the market just now.</h3><p>Your finds are still here. Try again in a moment.</p><button className="button-primary" onClick={onRetry}>Try again</button></div>;
  if (!products?.length) return <div className="state-panel"><Search size={24} /><h3>No listings match this search.</h3><p>Try another phrase or browse a different corner of the market.</p></div>;
  return <div className="product-grid">{(Array.isArray(products) ? products : []).map((product) => <ProductCard key={product.id} product={product} />)}</div>;
}

function BrowsePage({ portal = false }: { portal?: boolean }) {
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [sort, setSort] = useState<'newest' | 'featured'>('featured');
  const params = { ...(search ? { search } : {}), ...(category !== 'all' ? { category } : {}), sort };
  const productsQuery = useGetProducts(params);
  const summaryQuery = useGetMarketplaceSummary();
  const health = useHealthCheck();
  const summary = summaryQuery.data;
  const products = productsQuery.data;
  const totalCount = summary?.totalListings ?? products?.length ?? 0;
  const handleSearch = (event: FormEvent) => { event.preventDefault(); setSearch(searchDraft.trim()); };
  return <PageShell>
    <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> THE WORLD, ON YOUR TERMS</div>
          <h1>Good things<br />find <em>their people.</em></h1>
          <p>A global market for the things we love, priced in Pi and shared between people around the world.</p>
          <form className="hero-search" onSubmit={handleSearch}>
            <Search size={19} /><input aria-label="Search marketplace" data-testid="input-market-search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="What are you looking for?" />
            <button type="submit" aria-label="Search listings"><ArrowRight size={18} /></button>
          </form>
          <div className="hero-facts"><span><b>{summaryQuery.isLoading ? '—' : totalCount.toLocaleString()}</b> listings to explore</span><span className="fact-divider" /><span><b>{summaryQuery.data?.activeSellers?.toLocaleString() ?? '—'}</b> independent sellers</span></div>
        </div>
        <div className="hero-art" aria-label="A featured electric car listing">
          <div className="hero-image-frame"><img src="/images/electric-sedan.jpg" alt="Electric sedan listed by a community seller" /></div>
          <div className="hero-image-tag"><span>01 / 08</span><b>Find your next favorite.</b><small>From a seller in Kigali</small></div>
          <div className="hero-stamp">A WORLD<br />OF FINDS</div>
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
        </div>
      </section>
      <section className="category-strip" id="categories">
        <div className="section-kicker"><span>01</span> Browse by category <span className="kicker-rule" /></div>
        <div className="category-scroll">{categoryItems.map(({ key, label, icon: Icon }) => <button data-testid={`filter-category-${key}`} key={key} className={category === key ? 'category-pill active' : 'category-pill'} onClick={() => setCategory(key)}><Icon size={15} />{label}{key !== 'all' && summary?.categories?.find((entry) => entry.category === key)?.count ? <span className="category-count">{summary.categories.find((entry) => entry.category === key)?.count}</span> : null}</button>)}</div>
      </section>
      <section className="market-section">
        <div className="market-heading">
          <div><div className="section-kicker"><span>02</span> The marketplace <span className="kicker-rule" /></div><h2>{search ? <>Results for <em>“{search}”</em></> : category !== 'all' ? categoryName(category) : 'Worth a closer look'}</h2><p>{portal ? 'Your community market, open for discovery.' : 'New arrivals and remarkable finds from around the world.'}</p></div>
          <div className="sort-wrap"><ListFilter size={15} /><label htmlFor="sort-listings">Sort</label><select id="sort-listings" data-testid="select-sort-listings" value={sort} onChange={(event) => setSort(event.target.value as 'newest' | 'featured')}><option value="featured">Featured first</option><option value="newest">Newest listings</option></select><ChevronDown size={14} /></div>
        </div>
        <ProductGrid products={products} loading={productsQuery.isLoading} error={productsQuery.isError} onRetry={() => void productsQuery.refetch()} />
        <div className="market-bottom"><span>Showing {products?.length ?? 0} of {totalCount} listings</span><span>More good things are added every day <ArrowDownLeft size={15} /></span></div>
      </section>
      <section className="seller-callout">
        <div className="callout-mark">π</div><div><div className="section-kicker">YOUR NEXT CHAPTER STARTS HERE</div><h2>Have something<br />worth passing on?</h2><p>Give a great item a new home. Your listing is free to create, and your public contact details help buyers reach you directly.</p><Link className="button-light" href="/list-product">List your item <ArrowRight size={16} /></Link></div>
        <div className="callout-aside"><span>Made for people,<br />not middlemen.</span><span className="callout-circles"><i /><i /><i /></span></div>
      </section>
      <div className="disclaimer-row"><ShieldCheck size={17} /><span>Pi prices are seller-set asking prices. Any USD community reference is informal and not an official Pi price.</span><span className={health.isError ? 'connection-status offline' : 'connection-status'}><i /> {health.isLoading ? 'Checking market' : health.isError ? 'Market reconnecting' : `Market ${health.data?.status || 'connected'}`}</span></div>
    </main>
  </PageShell>;
}

function DetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const productId = Number(id);
  const query = useGetProduct(Number.isFinite(productId) && productId > 0 ? productId : 0);
  const product = query.data;
  if (query.isLoading) return <PageShell><main className="content-page"><div className="detail-loading"><div className="skeleton-image" /><div className="skeleton-line" /><div className="skeleton-line short" /></div></main></PageShell>;
  if (query.isError || !product) return <PageShell><main className="content-page"><div className="state-panel"><CircleHelp size={24} /><h3>This listing has wandered off.</h3><p>It may have been removed or the link may be incorrect.</p><Link href="/" className="button-primary">Back to the marketplace</Link></div></main></PageShell>;
  return <PageShell><main className="content-page">
    <Link className="back-link" href="/"><ArrowLeft size={16} /> Back to the market</Link>
    <div className="detail-layout">
      <div className="detail-image-wrap"><img className="detail-image" src={product.imageUrl || imageByCategory[product.category]} alt={product.title} onError={(event) => { event.currentTarget.src = imageByCategory[product.category]; }} />{product.isFeatured && <span className="featured-flag"><Sparkles size={12} /> FEATURED LISTING</span>}</div>
      <article className="detail-copy">
        <div className="detail-eyebrow">{categoryName(product.category)} <span>·</span> {product.condition || 'Pre-loved'}</div>
        <h1>{product.title}</h1>
        <div className="detail-location"><MapPin size={15} /> {product.location}</div>
        <Price product={product} />
        <div className="price-note">Pi is the seller’s asking price. No payment or checkout is handled here.</div>
        <div className="detail-divider" />
        <h3>About this find</h3><p className="detail-description">{product.description}</p>
        <div className="seller-card">
          <div className="seller-card-top"><span className="seller-avatar">{product.sellerName.slice(0, 1).toUpperCase()}</span><div><Link href={`/sellers/${product.sellerId}`} className="seller-name-link">{product.sellerName} <ArrowUpRight size={14} /></Link><span className="seller-location">{product.sellerCountry} · Community seller</span></div><BadgeCheck className="verified-icon" size={18} /></div>
          <p>{product.sellerBio || 'A member of the Global Pi Marketplace International community.'}</p>
          <a className="button-primary contact-button" href={`mailto:${product.sellerEmail}?subject=${encodeURIComponent(`Question about ${product.title}`)}`}><Mail size={16} /> Contact seller</a>
          <span className="contact-caption">Your email app will open. Coordinate directly with the seller.</span>
        </div>
      </article>
    </div>
  </main></PageShell>;
}

function SellerPage() {
  const { sellerId = '' } = useParams<{ sellerId: string }>();
  const query = useGetSeller(sellerId);
  const seller = query.data;
  if (query.isLoading) return <PageShell><main className="content-page"><div className="seller-skeleton"><div className="skeleton-line" /><div className="skeleton-line short" /></div></main></PageShell>;
  if (query.isError || !seller) return <PageShell><main className="content-page"><div className="state-panel"><CircleHelp size={24} /><h3>We couldn’t find this seller.</h3><p>Try returning to the marketplace to discover other independent sellers.</p><Link href="/" className="button-primary">Explore listings</Link></div></main></PageShell>;
  return <PageShell><main className="content-page seller-page">
    <Link className="back-link" href="/"><ArrowLeft size={16} /> Back to the market</Link>
    <section className="seller-profile">
      <div className="profile-avatar">{seller.displayName.slice(0, 1).toUpperCase()}</div>
      <div className="profile-copy"><div className="section-kicker"><span className="eyebrow-dot" /> INDEPENDENT SELLER</div><h1>{seller.displayName}</h1><div className="profile-meta"><span><MapPin size={14} />{seller.country}</span><span><ShieldCheck size={14} />Member since {new Date(seller.memberSince).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span></div><p>{seller.bio || 'A community member sharing great finds with the world.'}</p></div>
      <a className="button-primary profile-contact" href={`mailto:${seller.contactEmail}?subject=${encodeURIComponent(`Hello ${seller.displayName}`)}`}><Mail size={16} /> Contact seller</a>
      <div className="profile-listing-count"><strong>{seller.listingCount}</strong><span>active listings</span></div>
    </section>
    <section className="market-section profile-listings"><div className="market-heading"><div><div className="section-kicker"><span>01</span> From this seller <span className="kicker-rule" /></div><h2>On the market</h2><p>Browse what {seller.displayName} has shared.</p></div></div>
      {seller.listings.length ? <div className="product-grid">{seller.listings.map((item) => <ProductCard key={item.id} product={item} />)}</div> : <div className="state-panel"><PackagePlus size={24} /><h3>Nothing listed just yet.</h3><p>Check back soon for new finds from {seller.displayName}.</p></div>}
    </section>
  </main></PageShell>;
}


function MyProductsPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const loadProducts = async () => {
    try {
      const response = await fetch('/api/my/products', { credentials: 'include' });
      if (!response.ok) throw new Error('Could not load your products.');
      setProducts(await response.json());
    } catch {
      setNotice('Could not load your products. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSignedIn) void loadProducts();
  }, [isSignedIn]);

  const editProduct = async (product: Product) => {
    const title = window.prompt('Product title:', product.title);
    if (title === null || !title.trim()) return;
    const description = window.prompt('Description:', product.description);
    if (description === null) return;
    const price = window.prompt('Price in Pi:', String(product.pricePi));
    if (price === null || !Number.isFinite(Number(price)) || Number(price) <= 0) return;

    const response = await fetch(`/api/products/${product.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim(),
        description: description.trim(),
        category: product.category,
        pricePi: Number(price),
        communityGcvPriceUsd: product.communityGcvPriceUsd,
        imageUrl: product.imageUrl,
        location: product.location,
        condition: product.condition,
      }),
    });

    if (!response.ok) {
      setNotice('Could not update this product.');
      return;
    }
    setNotice('Product updated successfully.');
    await loadProducts();
  };

  const deleteProduct = async (product: Product) => {
    if (!window.confirm(`Delete "${product.title}" permanently?`)) return;
    const response = await fetch(`/api/products/${product.id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!response.ok) {
      setNotice('Could not delete this product.');
      return;
    }
    setNotice('Product deleted.');
    await loadProducts();
  };

  if (!isLoaded || loading) return <PageShell><main className="content-page"><p>Loading your products...</p></main></PageShell>;
  if (!isSignedIn) return <Redirect to="/sign-in" />;

  return <PageShell><main className="content-page">
    <h1>My Products</h1>
    <p>Manage the products you have listed.</p>
    {notice && <p role="status">{notice}</p>}
    {products.length === 0
      ? <div className="state-panel"><h3>No products listed yet.</h3><Link href="/list-product" className="button-primary">Sell an item</Link></div>
      : <div className="product-grid">{products.map(product =>
        <article className="product-card" key={product.id}>
          <ProductCard product={product} />
          <div className="product-info">
            <button className="button-primary" onClick={() => void editProduct(product)}>Edit</button>
            <button className="text-button" onClick={() => void deleteProduct(product)}>Delete</button>
          </div>
        </article>
      )}</div>}
  </main></PageShell>;
}


function SellerProfilePage() {
  const { isLoaded, isSignedIn } = useAuth();
  const [profile, setProfile] = useState<any>({});
  const [message, setMessage] = useState("Loading...");
  useEffect(() => {
    if (!isSignedIn) return;
    fetch("/api/my/profile", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setProfile(d.profile || {}); setMessage(""); })
      .catch(() => setMessage("Could not load profile."));
  }, [isSignedIn]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("Saving...");
    try {
      const r = await fetch("/api/my/profile", {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile)
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Save failed");
      setProfile(d.profile || profile);
      setMessage("Profile saved successfully.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Save failed"); }
  }
  if (!isLoaded) return <PageShell>Loading...</PageShell>;
  if (!isSignedIn) return <Redirect to="/sign-in" />;
  return <PageShell><h2>Seller Profile</h2><form onSubmit={save}>
    <p><input required placeholder="Display name" value={profile.displayName || ""} onChange={e => setProfile({...profile, displayName:e.target.value})} /></p>
    <p><input required placeholder="Country" value={profile.country || ""} onChange={e => setProfile({...profile, country:e.target.value})} /></p>
    <p><input required type="email" placeholder="Contact email" value={profile.contactEmail || ""} onChange={e => setProfile({...profile, contactEmail:e.target.value})} /></p>
    <p><textarea placeholder="About your shop" value={profile.bio || ""} onChange={e => setProfile({...profile, bio:e.target.value})} /></p>
    <button type="submit">Save Profile</button>
  </form><p>{message}</p></PageShell>;
}

function OrdersPage({ view }: { view: "buyer" | "seller" }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [message, setMessage] = useState("Loading orders...");
  useEffect(() => {
    if (!isSignedIn) return;
    fetch(view === "buyer" ? "/api/my/orders" : "/api/seller/orders", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setOrders(d.orders || []); setMessage(""); })
      .catch(() => setMessage("Could not load orders."));
  }, [isSignedIn, view]);
  if (!isLoaded) return <PageShell>Loading...</PageShell>;
  if (!isSignedIn) return <Redirect to="/sign-in" />;
  return <PageShell><h2>{view === "buyer" ? "My Orders" : "Seller Orders"}</h2>
    {message && <p>{message}</p>}
    {orders.map(o => <article key={o.id}><h3>{o.title}</h3>
      <p>Order #{o.id} · {o.amountPi} Pi · {o.status}</p>
    </article>)}
    {!message && orders.length === 0 && <p>No orders yet.</p>}
  </PageShell>;
}

function ListProductPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [, setLocation] = useLocation();
  const create = useCreateProduct();
  const client = useQueryClient();
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    title: '', description: '', category: 'electronics' as ProductCategory, pricePi: '',
    communityGcvPriceUsd: '', imageUrl: '/images/laptop.jpg', location: '',
    condition: 'Good', sellerDisplayName: '', sellerCountry: '', sellerBio: '', sellerContactEmail: '',
  });
  useEffect(() => {
    if (!user) return;
    setForm((current) => ({
      ...current,
      sellerDisplayName: current.sellerDisplayName || user.fullName || user.firstName || '',
      sellerContactEmail: current.sellerContactEmail || user.primaryEmailAddress?.emailAddress || '',
    }));
  }, [user]);
  if (!isLoaded) return <PageShell><main className="content-page"><div className="form-loading"><div className="skeleton-line" /><div className="skeleton-line" /><div className="skeleton-line short" /></div></main></PageShell>;
  if (!isSignedIn) return <Redirect to="/sign-in" />;

  const update = (key: keyof typeof form, value: string) => setForm((previous) => {
    const next = { ...previous, [key]: value };
    if (key === 'category') next.imageUrl = imageByCategory[value as ProductCategory];
    return next;
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setNotice('');
    const input: ProductInput = {
      title: form.title.trim(), description: form.description.trim(), category: form.category,
      pricePi: Number(form.pricePi), communityGcvPriceUsd: form.communityGcvPriceUsd ? Number(form.communityGcvPriceUsd) : null,
      imageUrl: form.imageUrl.trim() || imageByCategory[form.category], location: form.location.trim(),
      condition: form.condition.trim() || null, sellerDisplayName: form.sellerDisplayName.trim(),
      sellerCountry: form.sellerCountry.trim(), sellerBio: form.sellerBio.trim() || null,
      sellerContactEmail: form.sellerContactEmail.trim(),
    };
    create.mutate({ data: input }, {
      onSuccess: (product) => {
        void client.invalidateQueries({ queryKey: getGetProductsQueryKey() });
        void client.invalidateQueries({ queryKey: getGetMarketplaceSummaryQueryKey() });
        setLocation(`/products/${product.id}`);
      },
      onError: () => setNotice('Your listing could not be published. Check the details and try again.'),
    });
  };
  return <PageShell><main className="content-page listing-page">
    <Link className="back-link" href="/"><ArrowLeft size={16} /> Back to the market</Link>
    <div className="form-intro"><div className="section-kicker"><span>SELL WITH THE COMMUNITY</span><span className="kicker-rule" /></div><h1>Give a good find<br /><em>a new home.</em></h1><p>Share the details and connect with interested buyers directly.</p></div>
    <form className="listing-form" onSubmit={submit}>
      <div className="form-section-title"><span>01</span><div><h2>Your listing</h2><p>Tell buyers what makes this item worth a look.</p></div></div>
      <label className="field-label">Listing title<input data-testid="input-listing-title" required minLength={3} maxLength={120} value={form.title} onChange={(e) => update('title', e.target.value)} placeholder="A clear, helpful title" /></label>
      <div className="form-two-col"><label className="field-label">Category<select data-testid="select-listing-category" value={form.category} onChange={(e) => update('category', e.target.value)}>{categoryItems.filter((item) => item.key !== 'all').map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label><label className="field-label">Condition<select value={form.condition} onChange={(e) => update('condition', e.target.value)}><option>New</option><option>Like new</option><option>Good</option><option>Fair</option><option>For parts</option></select></label></div>
      <label className="field-label">Description<textarea required minLength={10} maxLength={3000} rows={5} value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="Share useful details, dimensions, history, or anything a buyer should know." /></label>
      <div className="form-two-col"><label className="field-label">Asking price <span className="field-unit">π Pi</span><input data-testid="input-listing-price-pi" required type="number" min="0.01" step="any" value={form.pricePi} onChange={(e) => update('pricePi', e.target.value)} placeholder="0.00" /></label><label className="field-label">Community reference <span className="field-unit">USD (optional)</span><input type="number" min="0.01" step="any" value={form.communityGcvPriceUsd} onChange={(e) => update('communityGcvPriceUsd', e.target.value)} placeholder="Optional reference only" /><span className="field-help">Not an official Pi price. The seller’s Pi asking price is what matters.</span></label></div>
       <div className="form-two-col"><label className="field-label">Item location<input required minLength={2} maxLength={120} value={form.location} onChange={(e) => update('location', e.target.value)} placeholder="City, region" /></label><label className="field-label">Photo URL<input required type="text" pattern="https://.+|/images/.+" title="Use an HTTPS image link or a marketplace image under /images/." value={form.imageUrl} onChange={(e) => update('imageUrl', e.target.value)} placeholder="https://… or /images/…" /><span className="field-help">Use a direct HTTPS photo link or a sample image path.</span></label></div>
      <div className="form-section-title seller-form-title"><span>02</span><div><h2>Seller details</h2><p>These details are public so buyers can reach you.</p></div></div>
      <div className="public-contact-notice"><ShieldCheck size={17} /><span><b>Public contact details:</b> Your name, country, bio, and contact email will be visible to buyers on your seller profile. Only list an email address you’re comfortable sharing publicly.</span></div>
      <div className="form-two-col"><label className="field-label">Display name<input required minLength={2} maxLength={100} value={form.sellerDisplayName} onChange={(e) => update('sellerDisplayName', e.target.value)} placeholder="How buyers will know you" /></label><label className="field-label">Country<input required minLength={2} maxLength={100} value={form.sellerCountry} onChange={(e) => update('sellerCountry', e.target.value)} placeholder="Country" /></label></div>
      <label className="field-label">Public contact email<input required type="email" maxLength={320} value={form.sellerContactEmail} onChange={(e) => update('sellerContactEmail', e.target.value)} placeholder="you@example.com" /></label>
      <label className="field-label">A little about you <span className="field-unit">Optional</span><textarea rows={3} maxLength={500} value={form.sellerBio} onChange={(e) => update('sellerBio', e.target.value)} placeholder="Introduce yourself to the community." /></label>
      {notice && <div className="form-error" role="alert">{notice}</div>}
      <div className="form-submit-row"><span><ShieldCheck size={15} /> No checkout. Buyers contact you directly.</span><button className="button-primary" type="submit" disabled={create.isPending} data-testid="button-publish-listing">{create.isPending ? <><LoaderCircle className="spin" size={16} /> Publishing…</> : <>Publish listing <ArrowRight size={16} /></>}</button></div>
    </form>
  </main></PageShell>;
}

function HomeRedirect() {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) return <Redirect to="/marketplace" />;
  return <BrowsePage />;
}

function MarketplacePortal() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <BrowsePage portal />;
  if (!isSignedIn) return <Redirect to="/" />;
  return <BrowsePage portal />;
}

function SignInPage() {
  return <div className="auth-page"><Link href="/" className="auth-back"><ArrowLeft size={15} /> Back to marketplace</Link><div className="auth-copy"><span className="brand-mark">π</span><p>Find something good.<br />Meet someone new.</p></div><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></div>;
}

function SignUpPage() {
  return <div className="auth-page"><Link href="/" className="auth-back"><ArrowLeft size={15} /> Back to marketplace</Link><div className="auth-copy"><span className="brand-mark">π</span><p>Your next good find<br />starts with a hello.</p></div><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></div>;
}

function ClerkCacheInvalidator() {
  const { addListener } = useClerk();
  const client = useQueryClient();
  useEffect(() => {
    let previousId: string | null | undefined;
    const unsubscribe = addListener(({ user }) => {
      const nextId = user?.id ?? null;
      if (previousId !== undefined && previousId !== nextId) client.clear();
      previousId = nextId;
    });
    return unsubscribe;
  }, [addListener, client]);
  return null;
}

function ClerkRoutes() {
  const [, setLocation] = useLocation();
  return <ClerkProvider
    publishableKey={clerkPubKey}
    proxyUrl={clerkProxyUrl}
    appearance={clerkAppearance}
    signInUrl={`${basePath}/sign-in`}
    signUpUrl={`${basePath}/sign-up`}
    localization={{
      signIn: { start: { title: 'Welcome back to the market', subtitle: 'Sign in to share and discover.' } },
      signUp: { start: { title: 'Find your place in the market', subtitle: 'Create an account and meet the community.' } },
    }}
    routerPush={(to) => setLocation(stripBase(to))}
    routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
  >
    <ClerkCacheInvalidator />
    <Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/marketplace" component={MarketplacePortal} />
      <Route path="/products/:id" component={DetailPage} />
      <Route path="/sellers/:sellerId" component={SellerPage} />
      <Route path="/my-products" component={MyProductsPage} />
  <Route path="/my-profile" component={SellerProfilePage} />
  <Route path="/my-orders"><OrdersPage view="buyer" /></Route>
  <Route path="/seller-orders"><OrdersPage view="seller" /></Route>
      <Route path="/list-product" component={ListProductPage} />
      <Route path="/sign-in/*?" component={SignInPage} />
      <Route path="/sign-up/protect-check" component={SignUpPage} />
      <Route path="/sign-up/*?" component={SignUpPage} />
      <Route component={NotFound} />
    </Switch>
  </ClerkProvider>;
}

function App() {
  if (!clerkPubKey) throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={basePath}><ClerkRoutes /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
