import { useState, useEffect, useMemo, useRef } from "react";
import {
  ShoppingCart, Search, Package, TrendingUp, DollarSign, Users, LogOut,
  Plus, Trash2, Edit2, X, Star, Lock, BarChart3, ShoppingBag, Minus,
  CheckCircle2, ArrowLeft, Flame, AlertTriangle, Database
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

// ======================================================================
// CONFIGURAÇÃO DO SUPABASE — cole aqui a URL e a anon key do seu projeto
// (Project Settings → API, no painel do Supabase)
// ======================================================================
const SUPABASE_URL = "https://ukvoqissqsxvhhqskeae.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__o6FhrmFT_kA8yk0MmTTtQ_r_4UGW31";

// Rota secreta do painel admin: abra o link do site e adicione isso no final da URL.
// Ex.: .../artifacts/xxxx#painel-vendedor
const ADMIN_ROUTE_HASH = "#painel-vendedor";
const ADMIN_PASSWORD = "admin123";

const CATEGORIES = ["Eletrônicos", "Moda", "Casa", "Esportes", "Beleza", "Brinquedos"];

// As novas chaves da Supabase (sb_publishable_/sb_secret_) não são JWT, então
// só podem ir no header "apikey" — nunca no "Authorization: Bearer".
const sbHeaders = {
  apikey: SUPABASE_ANON_KEY,
  "Content-Type": "application/json",
};

async function sbGet(table, query = "") {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, { headers: sbHeaders });
  if (!res.ok) throw new Error(`Falha ao buscar ${table}`);
  return res.json();
}
async function sbInsert(table, data) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: { ...sbHeaders, Prefer: "return=representation" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Falha ao inserir em ${table}`);
  return res.json();
}
async function sbUpdate(table, id, data) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${id}`, {
    method: "PATCH",
    headers: { ...sbHeaders, Prefer: "return=representation" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Falha ao atualizar ${table}`);
  return res.json();
}
async function sbDelete(table, id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${id}`, { method: "DELETE", headers: sbHeaders });
  if (!res.ok) throw new Error(`Falha ao excluir de ${table}`);
}

function formatBRL(value) {
  return (value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function Toast({ message, onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2600);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 bg-[#1C1C2B] text-white px-5 py-3 rounded-full shadow-2xl border border-[#FF4D6D]/40">
      <CheckCircle2 size={18} className="text-[#7CFF6B]" />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}

export default function App() {
  const isConfigured = !SUPABASE_URL.includes("YOUR-PROJECT") && !SUPABASE_ANON_KEY.includes("YOUR-ANON");

  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState(!isConfigured);
  const [errorDetail, setErrorDetail] = useState("");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [visitors, setVisitors] = useState(0);
  const [view, setView] = useState("store"); // store | admin
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("Todas");
  const [toast, setToast] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [buyerName, setBuyerName] = useState("");

  const [loginOpen, setLoginOpen] = useState(false);
  const [pwd, setPwd] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  const [productModal, setProductModal] = useState(null);
  const hasCountedVisit = useRef(false);

  // Detecta a rota secreta do admin (não existe nenhum botão visível para isso)
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === ADMIN_ROUTE_HASH) {
      setLoginOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!isConfigured) { setLoading(false); return; }
    (async () => {
      try {
        const [p, o] = await Promise.all([
          sbGet("products", "?select=*&order=created_at.desc"),
          sbGet("orders", "?select=*&order=created_at.desc"),
        ]);
        setProducts(p);
        setOrders(o);

        const v = await sbGet("visitors", "?select=*&id=eq.1");
        let count = v?.[0]?.count ?? 0;
        if (!hasCountedVisit.current) {
          hasCountedVisit.current = true;
          count += 1;
          await sbUpdate("visitors", 1, { count });
        }
        setVisitors(count);
        setConfigError(false);
      } catch (e) {
        console.error(e);
        setErrorDetail(e.message || String(e));
        setConfigError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [isConfigured]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = activeCategory === "Todas" || p.category === activeCategory;
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [products, activeCategory, search]);

  const cartItems = cart.map((c) => {
    const product = products.find((p) => p.id === c.productId);
    return product ? { ...product, qty: c.qty } : null;
  }).filter(Boolean);
  const cartTotal = cartItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);

  function addToCart(product) {
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        return prev.map((c) => c.productId === product.id ? { ...c, qty: Math.min(c.qty + 1, product.stock) } : c);
      }
      return [...prev, { productId: product.id, qty: 1 }];
    });
    setToast(`${product.name} adicionado ao carrinho`);
    setCartOpen(true);
  }

  function updateQty(productId, delta) {
    setCart((prev) => prev.map((c) => {
      if (c.productId !== productId) return c;
      const product = products.find((p) => p.id === productId);
      const next = Math.max(1, Math.min(c.qty + delta, product?.stock ?? 99));
      return { ...c, qty: next };
    }));
  }

  function removeFromCart(productId) {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  }

  async function completeCheckout() {
    if (!buyerName.trim() || cartItems.length === 0) return;
    try {
      const itemsSnapshot = cartItems.map((i) => ({
        productId: i.id, name: i.name, category: i.category, price: i.price, cost: i.cost, qty: i.qty,
      }));
      const [newOrder] = await sbInsert("orders", { buyer: buyerName.trim(), items: itemsSnapshot, total: cartTotal });
      await Promise.all(cartItems.map((i) =>
        sbUpdate("products", i.id, { stock: Math.max(0, i.stock - i.qty) })
      ));
      setOrders((prev) => [newOrder, ...prev]);
      setProducts((prev) => prev.map((p) => {
        const item = cartItems.find((i) => i.id === p.id);
        return item ? { ...p, stock: Math.max(0, p.stock - item.qty) } : p;
      }));
      setCart([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      setBuyerName("");
      setToast("Pedido confirmado com sucesso! 🎉");
    } catch (e) {
      console.error(e);
      setToast("Erro ao enviar pedido para o Supabase");
    }
  }

  function tryLogin() {
    if (pwd === ADMIN_PASSWORD) {
      setIsAdmin(true);
      setView("admin");
      setLoginOpen(false);
      setPwd("");
      setPwdError("");
    } else {
      setPwdError("Senha incorreta. Tente novamente.");
    }
  }

  async function saveProduct(p) {
    try {
      if (p.id) {
        const [updated] = await sbUpdate("products", p.id, {
          name: p.name, price: p.price, cost: p.cost, stock: p.stock,
          category: p.category, emoji: p.emoji, rating: p.rating,
        });
        setProducts((prev) => prev.map((x) => x.id === p.id ? updated : x));
      } else {
        const [created] = await sbInsert("products", {
          name: p.name, price: p.price, cost: p.cost, stock: p.stock,
          category: p.category, emoji: p.emoji, rating: p.rating,
        });
        setProducts((prev) => [created, ...prev]);
      }
      setProductModal(null);
      setToast("Produto salvo com sucesso");
    } catch (e) {
      console.error(e);
      setToast("Erro ao salvar produto no Supabase");
    }
  }

  async function deleteProduct(id) {
    try {
      await sbDelete("products", id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      setToast("Produto removido");
    } catch (e) {
      console.error(e);
      setToast("Erro ao remover produto");
    }
  }

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const totalCost = orders.reduce((s, o) => s + o.items.reduce((s2, i) => s2 + i.cost * i.qty, 0), 0);
  const profit = totalRevenue - totalCost;
  const totalOrders = orders.length;

  const revenueByCategory = useMemo(() => {
    const map = {};
    orders.forEach((o) => o.items.forEach((i) => {
      map[i.category] = (map[i.category] || 0) + i.price * i.qty;
    }));
    return CATEGORIES.map((c) => ({ categoria: c, receita: Math.round((map[c] || 0) * 100) / 100 }));
  }, [orders]);

  if (loading) {
    return (
      <div className="w-full h-[600px] flex items-center justify-center bg-[#0C0C13]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#FFD400] border-t-transparent rounded-full animate-spin" />
          <span className="text-white/50 text-sm">Carregando loja...</span>
        </div>
      </div>
    );
  }

  if (configError) {
    return (
      <div className="w-full min-h-[600px] bg-[#0C0C13] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#1C1C2B] border border-white/10 rounded-2xl p-6 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#FF4D6D]/15 text-[#FF4D6D] flex items-center justify-center mx-auto mb-4">
            <Database size={22} />
          </div>
          <p className="font-bold text-white mb-2">Conecte seu Supabase</p>
          <p className="text-sm text-white/50 leading-relaxed mb-4">
            Este site está pronto para funcionar com seu banco de dados Supabase, mas ainda não recebeu
            as credenciais. Envie a URL do projeto e a chave <b>anon/public</b> para eu configurar,
            ou edite as constantes <code className="text-[#FFD400]">SUPABASE_URL</code> e{" "}
            <code className="text-[#FFD400]">SUPABASE_ANON_KEY</code> no topo do arquivo.
          </p>
          <p className="text-xs text-white/30 mb-3">Certifique-se também de ter criado as tabelas <b>products</b>, <b>orders</b> e <b>visitors</b>.</p>
          {errorDetail && (
            <p className="text-[11px] text-[#FF4D6D] bg-[#FF4D6D]/10 rounded-lg px-3 py-2 font-mono break-all">{errorDetail}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-[700px] bg-[#0C0C13] font-sans" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}

      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#FFD400] to-[#FF7A4D] shadow-lg shadow-black/30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">
          <button onClick={() => setView("store")} className="flex items-center gap-1.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#0C0C13] flex items-center justify-center">
              <Flame size={18} className="text-[#FFD400]" fill="#FFD400" />
            </div>
            <span className="text-xl font-black text-[#0C0C13] tracking-tight">Achô<span className="text-[#FF4D6D]">!</span></span>
          </button>

          {view === "store" && (
            <div className="flex-1 relative">
              <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0C0C13]/50" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar produtos, marcas e muito mais..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#0C0C13]/10 text-sm text-[#0C0C13] placeholder:text-[#0C0C13]/40 focus:outline-none focus:ring-2 focus:ring-[#0C0C13]/30 focus:bg-white shadow-inner transition"
              />
            </div>
          )}
          {view === "admin" && (
            <div className="flex-1 flex items-center gap-2">
              <BarChart3 size={20} className="text-[#0C0C13]" />
              <span className="font-bold text-[#0C0C13]">Painel Administrativo</span>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {view === "admin" && (
              <button
                onClick={() => setView("store")}
                className="flex items-center gap-1.5 text-sm font-semibold text-[#0C0C13] px-3 py-2 rounded-full hover:bg-black/10 transition"
              >
                <ArrowLeft size={15} /> Voltar à loja
              </button>
            )}
            {view === "store" && (
              <button onClick={() => setCartOpen(true)} className="relative w-10 h-10 rounded-full bg-[#0C0C13] flex items-center justify-center hover:scale-105 transition">
                <ShoppingCart size={18} className="text-white" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#FF4D6D] text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-[#FFD400]">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {view === "store" && (
          <div className="max-w-6xl mx-auto px-4 pb-2.5 flex gap-2 overflow-x-auto no-scrollbar">
            {["Todas", ...CATEGORIES].map((c) => (
              <button
                key={c}
                onClick={() => setActiveCategory(c)}
                className={`shrink-0 text-xs font-semibold px-3.5 py-1.5 rounded-full transition ${
                  activeCategory === c ? "bg-[#0C0C13] text-[#FFD400]" : "bg-black/10 text-[#0C0C13] hover:bg-black/20"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </header>

      {view === "store" && (
        <main className="max-w-6xl mx-auto px-4 py-6">
          <div className="mb-5 rounded-2xl bg-gradient-to-r from-[#FF4D6D] to-[#FF7A4D] p-5 flex items-center justify-between overflow-hidden relative">
            <div>
              <p className="text-white/90 text-xs font-bold tracking-widest uppercase mb-1">Ofertas do dia</p>
              <p className="text-white text-xl sm:text-2xl font-black">Até 40% OFF em Eletrônicos ⚡</p>
            </div>
            <div className="text-5xl hidden sm:block">🔥</div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="text-center py-24 text-white/30">
              <Package size={40} className="mx-auto mb-3" />
              <p className="font-semibold">
                {products.length === 0 ? "Nenhum produto cadastrado ainda" : "Nenhum produto encontrado"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {filteredProducts.map((p) => (
                <div key={p.id} className="bg-[#16161F] rounded-2xl p-3.5 flex flex-col hover:shadow-xl hover:shadow-black/40 transition-shadow border border-white/5 group">
                  <div className="aspect-square rounded-xl bg-[#0C0C13] flex items-center justify-center text-5xl mb-3 group-hover:scale-105 transition-transform">
                    {p.emoji}
                  </div>
                  <p className="text-[10px] font-bold text-[#FF4D6D] uppercase tracking-wide mb-0.5">{p.category}</p>
                  <p className="text-sm font-semibold text-white leading-snug line-clamp-2 mb-1.5 min-h-[2.5em]">{p.name}</p>
                  <div className="flex items-center gap-1 mb-1.5">
                    <Star size={12} className="text-[#FFC400]" fill="#FFC400" />
                    <span className="text-[11px] text-white/40 font-medium">{p.rating}</span>
                  </div>
                  <p className="text-lg font-black text-white mb-0.5">{formatBRL(p.price)}</p>
                  <p className="text-[11px] text-white/30 mb-3">
                    {p.stock > 0 ? `${p.stock} em estoque` : "Esgotado"}
                  </p>
                  <button
                    disabled={p.stock === 0}
                    onClick={() => addToCart(p)}
                    className="mt-auto w-full py-2 rounded-full bg-[#FFD400] hover:bg-[#FFC400] disabled:bg-white/10 disabled:text-white/30 text-[#0C0C13] text-xs font-bold transition"
                  >
                    {p.stock === 0 ? "Indisponível" : "Adicionar"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {view === "admin" && (
        <main className="max-w-6xl mx-auto px-4 py-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
            <StatCard icon={<TrendingUp size={18} />} label="Faturamento" value={formatBRL(totalRevenue)} color="#22C55E" />
            <StatCard icon={<DollarSign size={18} />} label="Custo total" value={formatBRL(totalCost)} color="#FF4D6D" />
            <StatCard icon={<ShoppingBag size={18} />} label="Lucro" value={formatBRL(profit)} color="#FFD400" highlight />
            <StatCard icon={<Users size={18} />} label="Visitantes" value={visitors} color="#3B82F6" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            <div className="lg:col-span-2 bg-[#16161F] rounded-2xl p-5 border border-white/5">
              <p className="font-bold text-white mb-4 text-sm">Receita por categoria</p>
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={revenueByCategory}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff15" />
                    <XAxis dataKey="categoria" tick={{ fontSize: 10, fill: "#ffffff80" }} interval={0} angle={-15} textAnchor="end" height={50} />
                    <YAxis tick={{ fontSize: 10, fill: "#ffffff80" }} />
                    <Tooltip formatter={(v) => formatBRL(v)} contentStyle={{ background: "#1C1C2B", border: "1px solid #ffffff20", borderRadius: 8, color: "#fff" }} />
                    <Bar dataKey="receita" fill="#FF4D6D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-[#16161F] rounded-2xl p-5 border border-white/5 flex flex-col">
              <p className="font-bold text-white mb-4 text-sm">Resumo</p>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span className="text-white/40">Pedidos totais</span><span className="font-bold text-white">{totalOrders}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Produtos ativos</span><span className="font-bold text-white">{products.length}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Ticket médio</span><span className="font-bold text-white">{formatBRL(totalOrders ? totalRevenue / totalOrders : 0)}</span></div>
                <div className="flex justify-between"><span className="text-white/40">Margem de lucro</span><span className="font-bold text-white">{totalRevenue ? ((profit / totalRevenue) * 100).toFixed(1) : "0"}%</span></div>
              </div>
            </div>
          </div>

          <div className="bg-[#16161F] rounded-2xl p-5 border border-white/5 mb-6">
            <div className="flex items-center justify-between mb-4">
              <p className="font-bold text-white text-sm">Produtos</p>
              <button onClick={() => setProductModal("new")} className="flex items-center gap-1 text-xs font-bold bg-[#FFD400] text-[#0C0C13] px-3 py-2 rounded-full hover:opacity-90">
                <Plus size={14} /> Novo produto
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-white/30 border-b border-white/5">
                    <th className="py-2 pr-3">Produto</th>
                    <th className="py-2 pr-3">Categoria</th>
                    <th className="py-2 pr-3">Preço</th>
                    <th className="py-2 pr-3">Custo</th>
                    <th className="py-2 pr-3">Estoque</th>
                    <th className="py-2 pr-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b border-white/5 last:border-0">
                      <td className="py-2.5 pr-3 font-medium text-white flex items-center gap-2"><span className="text-lg">{p.emoji}</span>{p.name}</td>
                      <td className="py-2.5 pr-3 text-white/50">{p.category}</td>
                      <td className="py-2.5 pr-3 font-semibold text-white">{formatBRL(p.price)}</td>
                      <td className="py-2.5 pr-3 text-white/50">{formatBRL(p.cost)}</td>
                      <td className="py-2.5 pr-3 text-white/70">{p.stock}</td>
                      <td className="py-2.5 pr-3">
                        <div className="flex gap-1.5">
                          <button onClick={() => setProductModal(p)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/60"><Edit2 size={13} /></button>
                          <button onClick={() => deleteProduct(p.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-400"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {products.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-white/30">Nenhum produto cadastrado ainda</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#16161F] rounded-2xl p-5 border border-white/5">
            <p className="font-bold text-white mb-4 text-sm">Últimos pedidos</p>
            {orders.length === 0 ? (
              <p className="text-xs text-white/30 py-6 text-center">Nenhum pedido ainda</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-white/30 border-b border-white/5">
                      <th className="py-2 pr-3">Cliente</th>
                      <th className="py-2 pr-3">Itens</th>
                      <th className="py-2 pr-3">Data</th>
                      <th className="py-2 pr-3">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 15).map((o) => (
                      <tr key={o.id} className="border-b border-white/5 last:border-0">
                        <td className="py-2.5 pr-3 font-medium text-white">{o.buyer}</td>
                        <td className="py-2.5 pr-3 text-white/50">{o.items.map((i) => `${i.qty}x ${i.name}`).join(", ")}</td>
                        <td className="py-2.5 pr-3 text-white/50">{new Date(o.created_at || o.date).toLocaleString("pt-BR")}</td>
                        <td className="py-2.5 pr-3 font-bold text-white">{formatBRL(o.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      )}

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/60" onClick={() => setCartOpen(false)} />
          <div className="relative w-full max-w-sm bg-[#16161F] h-full shadow-2xl flex flex-col border-l border-white/10">
            <div className="flex items-center justify-between p-4 border-b border-white/5">
              <p className="font-bold text-white">Seu carrinho</p>
              <button onClick={() => setCartOpen(false)} className="text-white/50 hover:text-white"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cartItems.length === 0 ? (
                <p className="text-sm text-white/30 text-center py-10">Seu carrinho está vazio</p>
              ) : cartItems.map((item) => (
                <div key={item.id} className="flex gap-3 items-center border-b border-white/5 pb-3">
                  <div className="w-12 h-12 rounded-lg bg-[#0C0C13] flex items-center justify-center text-2xl shrink-0">{item.emoji}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-white line-clamp-1">{item.name}</p>
                    <p className="text-xs text-white/40">{formatBRL(item.price)}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <button onClick={() => updateQty(item.id, -1)} className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white"><Minus size={11} /></button>
                      <span className="text-xs font-bold w-4 text-center text-white">{item.qty}</span>
                      <button onClick={() => updateQty(item.id, 1)} className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-white"><Plus size={11} /></button>
                    </div>
                  </div>
                  <button onClick={() => removeFromCart(item.id)} className="text-red-400 hover:text-red-300 shrink-0"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-white/5">
              <div className="flex justify-between mb-3 text-sm">
                <span className="text-white/40">Total</span>
                <span className="font-black text-lg text-white">{formatBRL(cartTotal)}</span>
              </div>
              <button
                disabled={cartItems.length === 0}
                onClick={() => setCheckoutOpen(true)}
                className="w-full py-3 rounded-full bg-[#FF4D6D] disabled:bg-white/10 disabled:text-white/30 text-white font-bold text-sm hover:opacity-90 transition"
              >
                Finalizar compra
              </button>
            </div>
          </div>
        </div>
      )}

      {checkoutOpen && (
        <Modal onClose={() => setCheckoutOpen(false)}>
          <p className="font-bold text-white mb-1">Finalizar pedido</p>
          <p className="text-xs text-white/40 mb-4">Total: <span className="font-bold text-white">{formatBRL(cartTotal)}</span></p>
          <input
            autoFocus
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            placeholder="Seu nome completo"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white placeholder:text-white/30 mb-4 focus:outline-none focus:ring-2 focus:ring-[#FF4D6D]"
          />
          <button
            onClick={completeCheckout}
            disabled={!buyerName.trim()}
            className="w-full py-2.5 rounded-full bg-[#FF4D6D] disabled:bg-white/10 disabled:text-white/30 text-white font-bold text-sm"
          >
            Confirmar pedido
          </button>
        </Modal>
      )}

      {loginOpen && (
        <Modal onClose={() => { setLoginOpen(false); setPwd(""); setPwdError(""); if (window.location.hash === ADMIN_ROUTE_HASH) window.location.hash = ""; }}>
          <div className="flex items-center gap-2 mb-1">
            <Lock size={16} className="text-white" />
            <p className="font-bold text-white">Área do vendedor</p>
          </div>
          <p className="text-xs text-white/40 mb-4">Digite a senha de administrador para continuar.</p>
          <input
            autoFocus
            type="password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && tryLogin()}
            placeholder="Senha"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white placeholder:text-white/30 mb-2 focus:outline-none focus:ring-2 focus:ring-[#FF4D6D]"
          />
          {pwdError && <p className="text-xs text-red-400 mb-2 flex items-center gap-1"><AlertTriangle size={12} />{pwdError}</p>}
          <button onClick={tryLogin} className="w-full py-2.5 rounded-full bg-[#FFD400] text-[#0C0C13] font-bold text-sm">
            Entrar
          </button>
        </Modal>
      )}

      {productModal && (
        <ProductModal
          product={productModal === "new" ? null : productModal}
          onClose={() => setProductModal(null)}
          onSave={saveProduct}
        />
      )}

      {isAdmin && view === "admin" && (
        <button
          onClick={() => { setIsAdmin(false); setView("store"); if (window.location.hash === ADMIN_ROUTE_HASH) window.location.hash = ""; }}
          className="fixed bottom-5 right-5 flex items-center gap-1.5 bg-[#16161F] border border-white/10 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg hover:bg-white/10"
        >
          <LogOut size={13} /> Sair do painel
        </button>
      )}

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .line-clamp-1 { display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
      `}</style>
    </div>
  );
}

function StatCard({ icon, label, value, color, highlight }) {
  return (
    <div className={`rounded-2xl p-4 border ${highlight ? "bg-gradient-to-br from-[#1C1C2B] to-[#0C0C13] border-[#FFD400]/20" : "bg-[#16161F] border-white/5"}`}>
      <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-3" style={{ backgroundColor: color + "20", color }}>
        {icon}
      </div>
      <p className="text-[11px] font-medium mb-0.5 text-white/40">{label}</p>
      <p className="text-lg font-black text-white">{value}</p>
    </div>
  );
}

function Modal({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-[#16161F] border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <button onClick={onClose} className="absolute top-4 right-4 text-white/30 hover:text-white"><X size={17} /></button>
        {children}
      </div>
    </div>
  );
}

function ProductModal({ product, onClose, onSave }) {
  const [form, setForm] = useState(product || {
    name: "", price: "", cost: "", stock: "", category: CATEGORIES[0], emoji: "📦", rating: 4.5,
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  function submit() {
    if (!form.name || !form.price || !form.cost || form.stock === "") return;
    onSave({
      ...form,
      id: product?.id,
      price: parseFloat(form.price),
      cost: parseFloat(form.cost),
      stock: parseInt(form.stock),
      rating: parseFloat(form.rating) || 4.5,
    });
  }

  return (
    <Modal onClose={onClose}>
      <p className="font-bold text-white mb-4">{product ? "Editar produto" : "Novo produto"}</p>
      <div className="space-y-2.5">
        <div className="flex gap-2">
          <input value={form.emoji} onChange={(e) => set("emoji", e.target.value)} placeholder="🎧"
            className="w-14 px-2 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white text-center" />
          <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Nome do produto"
            className="flex-1 px-3 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white placeholder:text-white/30" />
        </div>
        <select value={form.category} onChange={(e) => set("category", e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white">
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          <input value={form.price} onChange={(e) => set("price", e.target.value)} type="number" placeholder="Preço (R$)"
            className="flex-1 px-3 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white placeholder:text-white/30" />
          <input value={form.cost} onChange={(e) => set("cost", e.target.value)} type="number" placeholder="Custo (R$)"
            className="flex-1 px-3 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white placeholder:text-white/30" />
        </div>
        <input value={form.stock} onChange={(e) => set("stock", e.target.value)} type="number" placeholder="Estoque"
          className="w-full px-3 py-2.5 rounded-xl bg-[#0C0C13] border border-white/10 text-sm text-white placeholder:text-white/30" />
      </div>
      <button onClick={submit} className="w-full mt-4 py-2.5 rounded-full bg-[#FFD400] text-[#0C0C13] font-bold text-sm">
        Salvar produto
      </button>
    </Modal>
  );
}
