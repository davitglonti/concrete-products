import React, { useState, useRef, useMemo, Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { useData } from "../../context/DataContext";
import { getAdminIdToken } from "../../services/firebaseService";
import { hasPurchaseIntent } from "../../utils/leadIntent";

// Lazy-loaded administrative managers to keep AdminDashboard initial bundle lightweight
const SiteSettingsManager = lazy(() => import("../../components/admin/SiteSettingsManager"));
const HomeSectionsManager = lazy(() => import("../../components/admin/HomeSectionsManager"));
const SEOManager = lazy(() => import("../../components/admin/SEOManager"));
const CalculatorManager = lazy(() => import("../../components/admin/CalculatorManager"));

const AdminTabLoader = () => (
  <div className="p-12 flex flex-col items-center justify-center bg-stone-900/50 border border-stone-800 rounded-3xl">
    <div className="w-8 h-8 border-2 border-stone-700 border-t-amber-500 rounded-full animate-spin mb-3" />
    <span className="text-xs text-stone-400 font-mono">მოდული იტვირთება...</span>
  </div>
);
import {
  Trash2,
  Plus,
  LogOut,
  ExternalLink,
  Upload,
  Image as ImageIcon,
  X,
  Edit2,
  Check,
  Link as LinkIcon,
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Cloud,
  Star,
  FolderPlus,
  FolderTree,
  Tag,
  Layers,
  Sliders,
  Palette,
  Search,
  Calculator as CalcIcon,
  Package,
  MessageSquare,
  Sparkles,
  Settings,
  Globe,
  ChevronDown,
  ChevronUp,
  Zap,
} from "lucide-react";
import { findColorDetails } from "../../data/textureData";
import AdminToast from "../../components/admin/AdminToast";

export default function AdminDashboard() {
  const {
    isAdminAuthenticated,
    adminUser,
    authLoading,
    logoutAdmin,
    products,
    categories,
    projects,
    inquiries,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    updateCategory,
    deleteCategory,
    addProject,
    updateProject,
    deleteProject,
    seedInitialDataToFirebase,
    firebaseStatus,
    firebaseErrorMsg,
    isFirebaseConfigured,
    siteSettings,
  } = useData();

  const [tab, setTab] = useState("products");

  // Group AI chat turns by chatSessionId into unified conversation cards
  const groupedInquiries = useMemo(() => {
    const chatMap = new Map();
    const result = [];

    (inquiries || []).forEach((inq) => {
      if (inq.source === "ai_chat" && inq.chatSessionId) {
        if (!chatMap.has(inq.chatSessionId)) {
          const group = {
            id: inq.chatSessionId,
            isAiChat: true,
            isHotLead: Boolean(inq.isHotLead || hasPurchaseIntent(inq.userMessage)),
            name: inq.name,
            phone: inq.phone,
            email: inq.email || "",
            createdAt: inq.createdAt,
            latestAt: inq.createdAt,
            turns: [],
          };
          chatMap.set(inq.chatSessionId, group);
          result.push(group);
        }
        const group = chatMap.get(inq.chatSessionId);
        if (inq.isHotLead || hasPurchaseIntent(inq.userMessage)) {
          group.isHotLead = true;
        }
        if (inq.createdAt && (!group.latestAt || inq.createdAt > group.latestAt)) {
          group.latestAt = inq.createdAt;
        }
        if (inq.userMessage || inq.assistantReply) {
          group.turns.push({
            userMessage: inq.userMessage || "",
            assistantReply: inq.assistantReply || "",
            isHotTurn: Boolean(inq.isHotLead || hasPurchaseIntent(inq.userMessage)),
            createdAt: inq.createdAt || "",
          });
        }
      } else {
        result.push({
          ...inq,
          isAiChat: false,
          isHotLead: Boolean(inq.isHotLead || hasPurchaseIntent(inq.comment)),
          latestAt: inq.createdAt || "",
        });
      }
    });

    // Sort turns chronologically inside each chat, and put hot leads first, then newest-first
    result.forEach((item) => {
      if (item.isAiChat && item.turns.length > 1) {
        item.turns.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
      }
    });

    return result.sort((a, b) => {
      if (a.isHotLead !== b.isHotLead) return a.isHotLead ? -1 : 1;
      return (b.latestAt || "").localeCompare(a.latestAt || "");
    });
  }, [inquiries]);
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState(null);
  const [adminToast, setAdminToast] = useState(null);

  const showAdminToast = (msg) => {
    setAdminToast(msg);
    setTimeout(() => setAdminToast(null), 3500);
  };

  const handleSeedFirebase = async () => {
    if (!window.confirm("გსურთ საწყისი კატალოგის და პროექტების Firebase-ში ატვირთვა?")) return;
    setIsSeeding(true);
    const res = await seedInitialDataToFirebase();
    setIsSeeding(false);
    setSeedNotice(res.message);
    setTimeout(() => setSeedNotice(null), 6000);
  };

  // Editing state
  const [editingProductId, setEditingProductId] = useState(null);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [editingCategoryId, setEditingCategoryId] = useState(null);

  // Form states
  const [newProd, setNewProd] = useState({
    name: "",
    category: "steps",
    categoryLabel: "საფეხურები",
    price: "",
    priceUnit: "₾ / ცალი",
    shortDesc: "",
    description: "",
    dimensions: "",
    weight: "",
    concreteGrade: "B35",
    frostResistance: "F300",
    surface: "ქვიშაჭავლური",
    baseColorName: "კლასიკური ნაცრისფერი",
    image: "",
    images: [],
    cardImage: "",
    colors: [],
    colorVariants: [],
    featured: false,
    metaTitle: "",
    metaDescription: "",
    metaKeywords: "",
    metaImage: "",
    sku: "",
  });

  const [showProductSeoPanel, setShowProductSeoPanel] = useState(false);
  const [seoGenSuccess, setSeoGenSuccess] = useState(false);
  const [isGeneratingSeo, setIsGeneratingSeo] = useState(false);
  const [tempProductUrl, setTempProductUrl] = useState("");

  const [newCat, setNewCat] = useState({
    title: "",
    label: "",
    id: "",
    description: "",
    badge: "",
    image: "",
  });
  const [catImageMode, setCatImageMode] = useState("file");
  const catFileInputRef = useRef(null);

  const [newProj, setNewProj] = useState({
    title: "",
    location: "",
    year: new Date().getFullYear().toString(),
    scope: "",
    client: "",
    duration: "",
    concreteGrade: "B40",
    description: "",
    challenge: "",
    solution: "",
    image: "",
    images: [],
  });

  const [tempProjectUrl, setTempProjectUrl] = useState("");
  const [productImageMode, setProductImageMode] = useState("file"); // 'file' | 'url'
  const [projectImageMode, setProjectImageMode] = useState("file"); // 'file' | 'url'

  const productFileInputRef = useRef(null);
  const cardImageFileInputRef = useRef(null);
  const projectFileInputRef = useRef(null);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-stone-950 flex flex-col items-center justify-center text-stone-400 gap-3">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-medium">მოწმდება ავტორიზაცია...</span>
      </div>
    );
  }

  if (!isAdminAuthenticated) {
    return <AdminLogin />;
  }

  // Compress & convert file to data URL
  const processImageFile = (file, callback) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 900;
        const MAX_HEIGHT = 900;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        // Compress to high performance, optimized WebP format (with JPEG fallback)
        let compressedUrl;
        try {
          compressedUrl = canvas.toDataURL("image/webp", 0.8);
          if (!compressedUrl.startsWith("data:image/webp")) {
            compressedUrl = canvas.toDataURL("image/jpeg", 0.75);
          }
        } catch {
          compressedUrl = canvas.toDataURL("image/jpeg", 0.75);
        }
        callback(compressedUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Card cover image upload (shown only in catalog cards, hidden on ProductDetails)
  const handleCardImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processImageFile(file, (dataUrl) => {
      setNewProd((prev) => ({ ...prev, cardImage: dataUrl }));
      if (cardImageFileInputRef.current) cardImageFileInputRef.current.value = "";
    });
  };

  // Multi-image upload for products
  const handleProductFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    let processedCount = 0;
    const newImgs = [];

    files.forEach((file) => {
      processImageFile(file, (dataUrl) => {
        newImgs.push(dataUrl);
        processedCount++;
        if (processedCount === files.length) {
          setNewProd((prev) => {
            const currentImages =
              Array.isArray(prev.images) && prev.images.length > 0
                ? prev.images
                : prev.image
                ? [prev.image]
                : [];
            const updated = [...currentImages, ...newImgs];
            return {
              ...prev,
              images: updated,
              image: updated[0] || "",
            };
          });
          if (productFileInputRef.current) productFileInputRef.current.value = "";
        }
      });
    });
  };

  const handleAddProductImageUrl = () => {
    if (!tempProductUrl.trim()) return;
    setNewProd((prev) => {
      const currentImages =
        Array.isArray(prev.images) && prev.images.length > 0
          ? prev.images
          : prev.image
          ? [prev.image]
          : [];
      const updated = [...currentImages, tempProductUrl.trim()];
      return {
        ...prev,
        images: updated,
        image: updated[0] || "",
      };
    });
    setTempProductUrl("");
  };

  const handleRemoveProductImage = (indexToRemove) => {
    setNewProd((prev) => {
      const currentImages =
        Array.isArray(prev.images) && prev.images.length > 0
          ? prev.images
          : prev.image
          ? [prev.image]
          : [];
      const updated = currentImages.filter((_, idx) => idx !== indexToRemove);
      return {
        ...prev,
        images: updated,
        image: updated[0] || "",
      };
    });
  };

  const handleSetMainProductImage = (indexToMain) => {
    setNewProd((prev) => {
      const currentImages =
        Array.isArray(prev.images) && prev.images.length > 0
          ? prev.images
          : prev.image
          ? [prev.image]
          : [];
      if (indexToMain === 0 || !currentImages[indexToMain]) return prev;
      const target = currentImages[indexToMain];
      const rest = currentImages.filter((_, idx) => idx !== indexToMain);
      const reordered = [target, ...rest];
      return {
        ...prev,
        images: reordered,
        image: reordered[0] || "",
      };
    });
  };

  // Color Variants Management
  const handleAddColorVariant = () => {
    setNewProd((prev) => ({
      ...prev,
      colorVariants: [
        ...(prev.colorVariants || []),
        {
          id: "var_" + Date.now(),
          colorName: "",
          colorHex: "#3b6e4c",
          price: "",
          images: [],
        },
      ],
    }));
  };

  const handleRemoveColorVariant = (varId) => {
    setNewProd((prev) => ({
      ...prev,
      colorVariants: (prev.colorVariants || []).filter((v) => v.id !== varId),
    }));
  };

  const handleUpdateColorVariant = (varId, updates) => {
    setNewProd((prev) => ({
      ...prev,
      colorVariants: (prev.colorVariants || []).map((v) =>
        v.id === varId ? { ...v, ...updates } : v
      ),
    }));
  };

  const handleVariantFileChange = (varId, e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    let loaded = 0;
    const newUrls = [];
    files.forEach((file) => {
      processImageFile(file, (dataUrl) => {
        newUrls.push(dataUrl);
        loaded++;
        if (loaded === files.length) {
          setNewProd((prev) => ({
            ...prev,
            colorVariants: (prev.colorVariants || []).map((v) => {
              if (v.id !== varId) return v;
              const existing = Array.isArray(v.images) ? v.images : (v.image ? [v.image] : []);
              const updated = [...existing, ...newUrls];
              return {
                ...v,
                images: updated,
                image: updated[0] || "",
              };
            }),
          }));
        }
      });
    });
    e.target.value = "";
  };

  const handleRemoveVariantImage = (varId, imgIdx) => {
    setNewProd((prev) => ({
      ...prev,
      colorVariants: (prev.colorVariants || []).map((v) => {
        if (v.id !== varId) return v;
        const existing = Array.isArray(v.images) ? v.images : (v.image ? [v.image] : []);
        const updated = existing.filter((_, idx) => idx !== imgIdx);
        return {
          ...v,
          images: updated,
          image: updated[0] || "",
        };
      }),
    }));
  };

  const handleSetMainVariantImage = (varId, imgIdx) => {
    setNewProd((prev) => ({
      ...prev,
      colorVariants: (prev.colorVariants || []).map((v) => {
        if (v.id !== varId) return v;
        const existing = Array.isArray(v.images) ? v.images : (v.image ? [v.image] : []);
        if (imgIdx === 0 || !existing[imgIdx]) return v;
        const target = existing[imgIdx];
        const rest = existing.filter((_, idx) => idx !== imgIdx);
        const reordered = [target, ...rest];
        return {
          ...v,
          images: reordered,
          image: reordered[0],
        };
      }),
    }));
  };

  const handleProjectFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    let processedCount = 0;
    const newImgs = [];

    files.forEach((file) => {
      processImageFile(file, (dataUrl) => {
        newImgs.push(dataUrl);
        processedCount++;
        if (processedCount === files.length) {
          setNewProj((prev) => {
            const currentImages =
              Array.isArray(prev.images) && prev.images.length > 0
                ? prev.images
                : prev.image
                ? [prev.image]
                : [];
            const updated = [...currentImages, ...newImgs];
            return {
              ...prev,
              images: updated,
              image: updated[0] || "",
            };
          });
          if (projectFileInputRef.current) projectFileInputRef.current.value = "";
        }
      });
    });
  };

  const handleAddProjectImageUrl = () => {
    if (!tempProjectUrl.trim()) return;
    setNewProj((prev) => {
      const currentImages =
        Array.isArray(prev.images) && prev.images.length > 0
          ? prev.images
          : prev.image
          ? [prev.image]
          : [];
      const updated = [...currentImages, tempProjectUrl.trim()];
      return {
        ...prev,
        images: updated,
        image: updated[0] || "",
      };
    });
    setTempProjectUrl("");
  };

  const handleRemoveProjectImage = (indexToRemove) => {
    setNewProj((prev) => {
      const currentImages =
        Array.isArray(prev.images) && prev.images.length > 0
          ? prev.images
          : prev.image
          ? [prev.image]
          : [];
      const updated = currentImages.filter((_, idx) => idx !== indexToRemove);
      return {
        ...prev,
        images: updated,
        image: updated[0] || "",
      };
    });
  };

  const handleSetMainProjectImage = (indexToMain) => {
    setNewProj((prev) => {
      const currentImages =
        Array.isArray(prev.images) && prev.images.length > 0
          ? prev.images
          : prev.image
          ? [prev.image]
          : [];
      if (indexToMain === 0 || !currentImages[indexToMain]) return prev;
      const target = currentImages[indexToMain];
      const rest = currentImages.filter((_, idx) => idx !== indexToMain);
      const reordered = [target, ...rest];
      return {
        ...prev,
        images: reordered,
        image: reordered[0] || "",
      };
    });
  };

  const handleCatFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file, (dataUrl) => {
        setNewCat((prev) => ({ ...prev, image: dataUrl }));
      });
    }
  };

  const handleSaveCategory = (e) => {
    e.preventDefault();
    if (!newCat.title.trim()) {
      alert("გთხოვთ მიუთითოთ კატეგორიის დასახელება!");
      return;
    }

    const slug =
      newCat.id?.trim() ||
      newCat.title
        .toLowerCase()
        .replace(/[^a-z0-9]/gi, "-")
        .replace(/-+/g, "-") ||
      `cat-${Date.now()}`;

    const catPayload = {
      ...newCat,
      id: slug,
      label: newCat.label || newCat.title,
      badge: newCat.badge || newCat.label || newCat.title,
    };

    if (editingCategoryId) {
      updateCategory(editingCategoryId, catPayload);
      setEditingCategoryId(null);
      showAdminToast("კატეგორია წარმატებით განახლდა!");
    } else {
      addCategory(catPayload);
      showAdminToast("ახალი კატეგორია დაემატა!");
    }

    setNewCat({
      title: "",
      label: "",
      id: "",
      description: "",
      badge: "",
      image: "",
    });
    if (catFileInputRef.current) catFileInputRef.current.value = "";
  };

  const startEditCategory = (cat) => {
    setEditingCategoryId(cat.id);
    setNewCat({
      title: cat.title || "",
      label: cat.label || "",
      id: cat.id || "",
      description: cat.description || "",
      badge: cat.badge || "",
      image: cat.image || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEditCategory = () => {
    setEditingCategoryId(null);
    setNewCat({
      title: "",
      label: "",
      id: "",
      description: "",
      badge: "",
      image: "",
    });
    if (catFileInputRef.current) catFileInputRef.current.value = "";
  };

  const handleDeleteCategory = (catId, catTitle) => {
    const productsInCat = products.filter((p) => p.category === catId).length;
    let msg = `ნამდვილად გსურთ კატეგორიის "${catTitle}" წაშლა?`;
    if (productsInCat > 0) {
      msg = `ყურადღება! ამ კატეგორიაში არის ${productsInCat} პროდუქტი. წაშლის შემთხვევაში პროდუქტებს კატეგორია აღარ ექნებათ. გსურთ გაგრძელება?`;
    }
    if (confirm(msg)) {
      deleteCategory(catId);
    }
  };

  // 1-Click Smart AI Product SEO Generator (Gemini API with deterministic fallback)
  const handleAutoGenerateProductSEO = async () => {
    if (!newProd.name.trim()) {
      alert("გთხოვთ ჯერ მიუთითოთ პროდუქტის დასახელება!");
      return;
    }

    const catLabel = newProd.categoryLabel || "ბეტონის ნაკეთობა";
    const brandFull = `${siteSettings?.brandName || "MONOLITH"}${siteSettings?.brandSuffix || ".GE"}`;
    const autoSku =
      newProd.sku?.trim() ||
      `MNL-${(newProd.category || "PRD").toUpperCase().slice(0, 4)}-${Math.floor(100 + Math.random() * 900)}`;
    const autoImage = newProd.metaImage || (newProd.images?.[0] || newProd.image || "");
    const visionImage = newProd.images?.[0] || newProd.image || newProd.cardImage || "";

    setIsGeneratingSeo(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const idToken = await getAdminIdToken();
      const response = await fetch("/api/generate-seo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        signal: controller.signal,
        body: JSON.stringify({
          name: newProd.name.trim(),
          categoryLabel: catLabel,
          dimensions: newProd.dimensions,
          concreteGrade: newProd.concreteGrade,
          frostResistance: newProd.frostResistance,
          surface: newProd.surface,
          price: newProd.price,
          priceUnit: newProd.priceUnit,
          brandName: brandFull,
          image: visionImage,
        }),
      });

      if (response.ok) {
        const json = await response.json();
        if (json?.success && json?.data) {
          setNewProd((prev) => ({
            ...prev,
            metaTitle: json.data.metaTitle || prev.metaTitle,
            metaDescription: json.data.metaDescription || prev.metaDescription,
            metaKeywords: json.data.metaKeywords || prev.metaKeywords,
            shortDesc: prev.shortDesc?.trim() ? prev.shortDesc : json.data.shortDesc || "",
            description: prev.description?.trim() ? prev.description : json.data.description || "",
            sku: autoSku,
            metaImage: autoImage,
          }));
          setIsGeneratingSeo(false);
          setSeoGenSuccess(true);
          showAdminToast("✨ Gemini AI-მ წარმატებით დააგენერირა SEO და აღწერა!");
          setTimeout(() => setSeoGenSuccess(false), 2500);
          return;
        }
      }
    } catch {
      // Fallback to local smart generator below
    } finally {
      clearTimeout(timeoutId);
    }

    // Deterministic local fallback if AI endpoint is unavailable
    const specsList = [
      newProd.dimensions ? `ზომები: ${newProd.dimensions}` : "",
      newProd.concreteGrade ? `მარკა: ${newProd.concreteGrade}` : "მარკა B35",
      newProd.frostResistance ? `ყინვაგამძლეობა: ${newProd.frostResistance}` : "F300",
      newProd.price ? `ფასი: ${newProd.price} ₾` : "",
    ]
      .filter(Boolean)
      .join(", ");

    const autoTitle = `${newProd.name.trim()} — ${catLabel} | ${brandFull}`;
    let autoDesc = `${newProd.name.trim()} მწარმოებლისგან (${specsList}). მაღალი ხარისხი, საუკეთესო ფასი და მიწოდება საქართველოში.`;
    if (autoDesc.length > 158) {
      autoDesc = `${newProd.name.trim()} — ${specsList}. მწარმოებლის გარანტია და მიწოდება მთელ საქართველოში.`;
    }
    if (autoDesc.length > 160) {
      autoDesc = autoDesc.slice(0, 157).trim() + "...";
    }
    const autoKeywords = [
      newProd.name.trim(),
      catLabel,
      "ბეტონის ნაკეთობები",
      "არქიტექტურული ბეტონი",
      `${newProd.name.trim()} ფასი`,
      "თბილისი",
      "საქართველო",
    ].join(", ");

    setNewProd((prev) => ({
      ...prev,
      metaTitle: autoTitle,
      metaDescription: autoDesc,
      metaKeywords: autoKeywords,
      sku: autoSku,
      metaImage: autoImage,
    }));

    setIsGeneratingSeo(false);
    setSeoGenSuccess(true);
    setTimeout(() => setSeoGenSuccess(false), 2500);
  };

  // Product submit (Add or Edit)
  const handleSaveProduct = (e) => {
    e.preventDefault();
    const allImages =
      Array.isArray(newProd.images) && newProd.images.length > 0
        ? newProd.images
        : newProd.image
        ? [newProd.image]
        : [];

    if (allImages.length === 0) {
      alert("გთხოვთ ატვირთოთ მინიმუმ ერთი სურათი პროდუქტისთვის!");
      return;
    }

    const categoryObj = (categories || []).find((c) => c.id === newProd.category);
    const cleanedVariants = (newProd.colorVariants || []).map((v, idx) => {
      const vImgs = Array.isArray(v.images) && v.images.length > 0 ? v.images : (v.image ? [v.image] : []);
      const cName = v.colorName?.trim() || `დამატებითი ფერი ${idx + 1}`;
      return {
        id: v.id || `var_${Date.now()}_${idx}`,
        colorName: cName,
        colorHex: v.colorHex || findColorDetails(cName).hex,
        price: v.price ? Number(v.price) : 0,
        image: vImgs[0] || "",
        images: vImgs,
      };
    });

    const baseColor = newProd.baseColorName?.trim() || "კლასიკური ნაცრისფერი";
    const prodPayload = {
      ...newProd,
      image: allImages[0],
      images: allImages,
      cardImage: newProd.cardImage?.trim() || "",
      baseColorName: baseColor,
      colorVariants: cleanedVariants,
      colors: [baseColor, ...cleanedVariants.map((v) => v.colorName)],
      categoryLabel: categoryObj ? categoryObj.label : newProd.categoryLabel,
      price: newProd.price ? Number(newProd.price) : 0,
      featured: Boolean(newProd.featured),
      metaTitle: newProd.metaTitle?.trim() || "",
      metaDescription: newProd.metaDescription?.trim() || "",
      metaKeywords: newProd.metaKeywords?.trim() || "",
      metaImage: newProd.metaImage?.trim() || "",
      sku: newProd.sku?.trim() || "",
    };

    if (editingProductId) {
      updateProduct(editingProductId, prodPayload);
      setEditingProductId(null);
      showAdminToast("პროდუქტის ცვლილებები შენახულია!");
    } else {
      addProduct(prodPayload);
      showAdminToast("ახალი პროდუქტი დაემატა!");
    }

    // Reset
    setNewProd({
      name: "",
      category: categories?.[0]?.id || "steps",
      categoryLabel: categories?.[0]?.label || "საფეხურები",
      price: "",
      priceUnit: "₾ / ცალი",
      shortDesc: "",
      description: "",
      dimensions: "",
      weight: "",
      concreteGrade: "B35",
      frostResistance: "F300",
      surface: "ქვიშაჭავლური",
      baseColorName: "კლასიკური ნაცრისფერი",
      image: "",
      images: [],
      cardImage: "",
      colors: [],
      colorVariants: [],
      featured: false,
      metaTitle: "",
      metaDescription: "",
      metaKeywords: "",
      metaImage: "",
      sku: "",
    });
    setTempProductUrl("");
    if (productFileInputRef.current) productFileInputRef.current.value = "";
    if (cardImageFileInputRef.current) cardImageFileInputRef.current.value = "";
  };

  const startEditProduct = (item) => {
    setEditingProductId(item.id);
    const itemImages =
      Array.isArray(item.images) && item.images.length > 0
        ? item.images
        : item.image
        ? [item.image]
        : [];

    let initialVariants = Array.isArray(item.colorVariants) ? [...item.colorVariants] : [];
    let initialBaseImages = [...itemImages];
    let baseColorName =
      item.baseColorName || (Array.isArray(item.colors) ? item.colors[0] : "") || "კლასიკური ნაცრისფერი";

    // Auto-migrate legacy imageColors if present and no colorVariants yet:
    if (initialVariants.length === 0 && item.imageColors && Object.keys(item.imageColors).length > 0) {
      const mainColor = item.imageColors[0] || baseColorName;
      baseColorName = mainColor;
      const baseImgs = [];
      const varMap = {};

      itemImages.forEach((img, idx) => {
        const col = item.imageColors[idx];
        if (!col || col.toLowerCase() === mainColor.toLowerCase()) {
          baseImgs.push(img);
        } else {
          if (!varMap[col]) {
            varMap[col] = [];
          }
          varMap[col].push(img);
        }
      });

      if (Object.keys(varMap).length > 0) {
        initialBaseImages = baseImgs.length > 0 ? baseImgs : [itemImages[0]];
        Object.entries(varMap).forEach(([cName, cImgs], idx) => {
          initialVariants.push({
            id: `migrated-var-${idx}`,
            colorName: cName,
            colorHex: findColorDetails(cName).hex,
            price: item.price || 0,
            images: cImgs,
            image: cImgs[0] || "",
          });
        });
      }
    }

    setNewProd({
      name: item.name || "",
      category: item.category || "steps",
      categoryLabel: item.categoryLabel || "საფეხურები",
      price: item.price !== undefined && item.price !== null ? item.price.toString() : "",
      priceUnit: item.priceUnit || "₾ / ცალი",
      shortDesc: item.shortDesc || "",
      description: item.description || "",
      dimensions: item.dimensions || "",
      weight: item.weight || "",
      concreteGrade: item.concreteGrade || "B35",
      frostResistance: item.frostResistance || "F300",
      surface: item.surface || "ქვიშაჭავლური",
      baseColorName,
      image: initialBaseImages[0] || "",
      images: initialBaseImages,
      cardImage: item.cardImage || "",
      colorVariants: initialVariants,
      colors: Array.isArray(item.colors) ? item.colors : [],
      featured: Boolean(item.featured),
      metaTitle: item.metaTitle || "",
      metaDescription: item.metaDescription || "",
      metaKeywords: item.metaKeywords || "",
      metaImage: item.metaImage || "",
      sku: item.sku || "",
    });
    // If product has custom SEO, expand SEO panel by default on edit
    if (item.metaTitle || item.metaDescription) {
      setShowProductSeoPanel(true);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEditProduct = () => {
    setEditingProductId(null);
    setNewProd({
      name: "",
      category: categories?.[0]?.id || "steps",
      categoryLabel: categories?.[0]?.label || "საფეხურები",
      price: "",
      priceUnit: "₾ / ცალი",
      shortDesc: "",
      description: "",
      dimensions: "",
      weight: "",
      concreteGrade: "B35",
      frostResistance: "F300",
      surface: "ქვიშაჭავლური",
      baseColorName: "კლასიკური ნაცრისფერი",
      image: "",
      images: [],
      cardImage: "",
      colors: [],
      colorVariants: [],
      featured: false,
      metaTitle: "",
      metaDescription: "",
      metaKeywords: "",
      metaImage: "",
      sku: "",
    });
    setTempProductUrl("");
    if (productFileInputRef.current) productFileInputRef.current.value = "";
    if (cardImageFileInputRef.current) cardImageFileInputRef.current.value = "";
  };

  // Project submit (Add or Edit)
  const handleSaveProject = (e) => {
    e.preventDefault();
    const allImages =
      Array.isArray(newProj.images) && newProj.images.length > 0
        ? newProj.images
        : newProj.image
        ? [newProj.image]
        : [];

    if (allImages.length === 0) {
      alert("გთხოვთ ატვირთოთ ან მიუთითოთ პროექტის სურათი!");
      return;
    }

    const payload = {
      ...newProj,
      image: allImages[0],
      images: allImages,
    };

    if (editingProjectId) {
      updateProject(editingProjectId, payload);
      setEditingProjectId(null);
      showAdminToast("პროექტი წარმატებით განახლდა!");
    } else {
      addProject(payload);
      showAdminToast("ახალი პროექტი დაემატა!");
    }

    // Reset
    setNewProj({
      title: "",
      location: "",
      year: new Date().getFullYear().toString(),
      scope: "",
      client: "",
      duration: "",
      concreteGrade: "B40",
      description: "",
      challenge: "",
      solution: "",
      image: "",
      images: [],
    });
    setTempProjectUrl("");
    if (projectFileInputRef.current) projectFileInputRef.current.value = "";
  };

  const startEditProject = (item) => {
    setEditingProjectId(item.id);
    const itemImages =
      Array.isArray(item.images) && item.images.length > 0
        ? item.images
        : item.image
        ? [item.image]
        : [];
    setNewProj({
      title: item.title || "",
      location: item.location || "",
      year: item.year || new Date().getFullYear().toString(),
      scope: item.scope || "",
      client: item.client || "",
      duration: item.duration || "",
      concreteGrade: item.concreteGrade || "B40",
      description: item.description || "",
      challenge: item.challenge || "",
      solution: item.solution || "",
      image: itemImages[0] || "",
      images: itemImages,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelEditProject = () => {
    setEditingProjectId(null);
    setNewProj({
      title: "",
      location: "",
      year: new Date().getFullYear().toString(),
      scope: "",
      client: "",
      duration: "",
      concreteGrade: "B40",
      description: "",
      challenge: "",
      solution: "",
      image: "",
      images: [],
    });
    setTempProjectUrl("");
    if (projectFileInputRef.current) projectFileInputRef.current.value = "";
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100">
      {/* Admin Navbar */}
      <header className="border-b border-stone-800 bg-stone-900 px-3 sm:px-6 py-3 sm:py-4 flex items-center justify-between sticky top-0 z-40">
        <div>
          <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-1.5 sm:gap-2">
            <span>{siteSettings?.brandName || "MONOLITH"}</span>
            <span className="text-[11px] sm:text-xs bg-stone-800 text-stone-300 font-mono px-2 py-0.5 rounded">
              /admin
            </span>
          </h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {adminUser?.email && (
            <span className="text-xs text-stone-300 bg-stone-950 px-3 py-1.5 rounded-lg border border-stone-800 font-mono hidden md:inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              {adminUser.email}
            </span>
          )}
          <Link
            to="/"
            className="text-xs text-stone-300 hover:text-white flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 px-2.5 sm:px-3 py-1.5 rounded-lg transition"
            title="მთავარ საიტზე გადასვლა"
          >
            <span className="hidden sm:inline">საიტზე გადასვლა</span>
            <span className="sm:hidden">საიტი</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={logoutAdmin}
            className="text-xs bg-red-950/80 hover:bg-red-900 border border-red-800 text-red-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold transition cursor-pointer shadow-sm shrink-0"
            title="ადმინ პანელიდან გამოსვლა"
          >
            <LogOut className="w-3.5 h-3.5 text-red-400" />
            <span>გასვლა</span>
          </button>
        </div>
      </header>

      {/* Main Admin Area */}
      <div className="max-w-[1720px] mx-auto p-4 sm:p-6 lg:p-8">
        <AdminToast message={adminToast} type="success" onClose={() => setAdminToast(null)} />
        {/* Compact Firestore Status Bar */}
        <div className="mb-5 px-3.5 py-2.5 rounded-xl bg-stone-900/70 border border-stone-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center flex-wrap gap-2.5">
            <div className="flex items-center gap-1.5 font-semibold text-stone-200">
              <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Google Cloud Firestore:</span>
            </div>

            {firebaseStatus === "connected" && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                აქტიურია (ცოცხალი სინქრონიზაცია)
              </span>
            )}
            {firebaseStatus === "connecting" && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">
                <RefreshCw className="w-3 h-3 animate-spin" />
                უკავშირდება...
              </span>
            )}
            {firebaseStatus === "error" && (
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30"
                title={firebaseErrorMsg || "Firestore კავშირის შეცდომა"}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {firebaseErrorMsg?.toLowerCase().includes("permission")
                    ? "წვდომა აკრძალულია (Firestore Rules-ს შემოწმება სჭირდება)"
                    : firebaseErrorMsg?.toLowerCase().includes("not-found") ||
                      firebaseErrorMsg?.toLowerCase().includes("does not exist")
                    ? "საჭიროებს Firestore ბაზის შექმნას"
                    : `Firestore შეცდომა: ${firebaseErrorMsg || "კავშირი ვერ მოხერხდა"}`}
                </span>
              </span>
            )}
            {firebaseStatus === "disabled" && (
              <span className="text-[11px] text-stone-400">გათიშულია</span>
            )}

            {firebaseStatus === "error" && (
              <a
                href="https://console.firebase.google.com/project/concreteproducts-46cf3/firestore"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-amber-300 font-bold underline hover:text-white text-[11px] ml-2"
              >
                Firebase Console-ში გახსნა <ExternalLink className="w-3 h-3" />
              </a>
            )}

            {firebaseStatus === "connected" && (
              <span className="text-stone-500 text-[11px] hidden lg:inline">
                • კატალოგი და მოთხოვნები ინახება ღრუბლოვან ბაზაში
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {seedNotice && (
              <span className="text-[11px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-1 rounded-lg">
                {seedNotice}
              </span>
            )}
            <button
              onClick={handleSeedFirebase}
              disabled={isSeeding || firebaseStatus === "disabled"}
              className="px-3 py-1.5 bg-stone-800/90 hover:bg-stone-700 disabled:opacity-50 text-[11px] font-semibold text-stone-200 hover:text-white rounded-lg border border-stone-700/70 flex items-center gap-1.5 transition cursor-pointer shadow-sm"
              title="ატვირთავს საწყის კატალოგს Firebase-ში, თუ ბაზა ჯერ ცარიელია"
            >
              <Database className={`w-3.5 h-3.5 text-amber-400 ${isSeeding ? "animate-spin" : ""}`} />
              <span>{isSeeding ? "იტვირთება..." : "კატალოგის Firebase-ში ატვირთვა"}</span>
            </button>
          </div>
        </div>

        {/* Unified Single-Row Navigation Tabs */}
        <nav className="mb-6 bg-stone-900 border border-stone-800 p-1.5 rounded-2xl flex items-center gap-1 overflow-x-auto no-scrollbar shadow-sm">
          {/* GROUP 1: კატალოგი */}
          <button
            onClick={() => setTab("products")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "products"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <Package className="w-4 h-4" />
            <span>პროდუქცია</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                tab === "products"
                  ? "bg-stone-950/20 text-stone-950"
                  : "bg-stone-800 text-stone-400"
              }`}
            >
              {products.length}
            </span>
          </button>

          <button
            onClick={() => setTab("categories")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "categories"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <FolderTree className="w-4 h-4" />
            <span>კატეგორიები</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                tab === "categories"
                  ? "bg-stone-950/20 text-stone-950"
                  : "bg-stone-800 text-stone-400"
              }`}
            >
              {(categories || []).length}
            </span>
          </button>

          <button
            onClick={() => setTab("projects")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "projects"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>პროექტები</span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                tab === "projects"
                  ? "bg-stone-950/20 text-stone-950"
                  : "bg-stone-800 text-stone-400"
              }`}
            >
              {projects.length}
            </span>
          </button>

          {/* Divider */}
          <div className="w-px h-5 bg-stone-800 mx-1 shrink-0" />

          {/* GROUP 2: საიტი & ხელსაწყოები */}
          <button
            onClick={() => setTab("homeSections")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "homeSections"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>მთავარი გვერდი</span>
          </button>

          <button
            onClick={() => setTab("calculator")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "calculator"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <CalcIcon className="w-4 h-4" />
            <span>კალკულატორი</span>
          </button>

          <button
            onClick={() => setTab("seo")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "seo"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <Search className="w-4 h-4" />
            <span>SEO & Google</span>
          </button>

          {/* Divider */}
          <div className="w-px h-5 bg-stone-800 mx-1 shrink-0" />

          {/* GROUP 3: მართვა & პარამეტრები */}
          <button
            onClick={() => setTab("inquiries")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "inquiries"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>მოთხოვნები</span>
            {groupedInquiries.length > 0 ? (
              <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full animate-pulse">
                {groupedInquiries.length}
              </span>
            ) : (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                  tab === "inquiries"
                    ? "bg-stone-950/20 text-stone-950"
                    : "bg-stone-800 text-stone-500"
                }`}
              >
                0
              </span>
            )}
          </button>

          <button
            onClick={() => setTab("settings")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition shrink-0 cursor-pointer ${
              tab === "settings"
                ? "bg-amber-500 text-stone-950 shadow-sm"
                : "text-stone-300 hover:text-white hover:bg-stone-800/70"
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>საიტის პარამეტრები</span>
          </button>
        </nav>

        {/* TAB 1: PRODUCTS */}
        {tab === "products" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Form */}
            <form
              onSubmit={handleSaveProduct}
              className="lg:col-span-5 bg-stone-900 border border-stone-800 p-6 rounded-2xl space-y-4 h-fit sticky top-24"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-800">
                <div className="flex items-center justify-between w-full sm:w-auto">
                  <h2 className="font-bold text-white flex items-center gap-2 text-base">
                    {editingProductId ? (
                      <>
                        <Edit2 className="w-4 h-4 text-amber-400" />
                        <span>პროდუქტის რედაქტირება</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-white" />
                        <span>ახალი პროდუქტის დამატება</span>
                      </>
                    )}
                  </h2>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={cancelEditProduct}
                      className="text-xs text-stone-400 hover:text-white sm:hidden"
                    >
                      გაუქმება
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isGeneratingSeo}
                    onClick={handleAutoGenerateProductSEO}
                    className={`flex-1 sm:flex-none px-3.5 py-1.5 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 border shadow-sm disabled:opacity-60 cursor-pointer ${
                      seoGenSuccess
                        ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20"
                        : "bg-gradient-to-r from-amber-500/20 via-amber-400/15 to-amber-500/20 hover:from-amber-500 hover:to-amber-400 text-amber-400 hover:text-stone-950 border-amber-500/40 hover:border-amber-400"
                    }`}
                    title="Gemini AI-ით აღწერებისა და SEO პარამეტრების ავტომატური შევსება (ფოტოსა და სახელის მიხედვით)"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isGeneratingSeo ? "animate-spin text-amber-400" : ""}`} />
                    <span>
                      {isGeneratingSeo
                        ? "AI წერს აღწერას & SEO-ს..."
                        : seoGenSuccess
                        ? "✓ შევსებულია!"
                        : "✨ AI ავტო-შევსება (აღწერა & SEO)"}
                    </span>
                  </button>

                  {editingProductId && (
                    <button
                      type="button"
                      onClick={cancelEditProduct}
                      className="text-xs text-stone-400 hover:text-white hidden sm:inline-block px-2 py-1"
                    >
                      გაუქმება
                    </button>
                  )}
                </div>
              </div>

              {/* Title & Category */}
              <div>
                <label className="text-xs text-stone-400 block mb-1 font-medium">
                  დასახელება *
                </label>
                <input
                  required
                  placeholder="მაგ: მონოლითური საფეხური L-120"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-stone-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    კატეგორია *
                  </label>
                  <select
                    value={newProd.category}
                    onChange={(e) => {
                      const selCat = (categories || []).find((c) => c.id === e.target.value);
                      setNewProd({
                        ...newProd,
                        category: e.target.value,
                        categoryLabel: selCat ? selCat.label : e.target.value,
                      });
                    }}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-stone-500"
                  >
                    {(categories || []).map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.title} ({cat.label})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    ფასი (₾)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      placeholder="მაგ: 145"
                      value={newProd.price}
                      onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                      className="w-1/2 bg-stone-950 border border-stone-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-stone-500"
                    />
                    <input
                      placeholder="₾ / ცალი"
                      value={newProd.priceUnit}
                      onChange={(e) => setNewProd({ ...newProd, priceUnit: e.target.value })}
                      className="w-1/2 bg-stone-950 border border-stone-800 rounded-xl px-2.5 py-2.5 text-xs text-white focus:outline-none focus:border-stone-500"
                    />
                  </div>
                </div>
              </div>

              {/* CARD COVER PHOTO (Shown ONLY in Catalog Cards, NOT on Product Details page) */}
              <div className="p-4 rounded-xl bg-stone-950/70 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-stone-800/60">
                  <div>
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>საჩვენებელი ფოტო (კატალოგის ბარათისთვის)</span>
                    </label>
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      გამოჩნდება მხოლოდ საერთო კატალოგში (ბარათზე). პროდუქტის გვერდზე გახსნისას ეს ფოტო არ გამოჩნდება.
                    </span>
                  </div>
                </div>

                <input
                  type="file"
                  ref={cardImageFileInputRef}
                  accept="image/*"
                  onChange={handleCardImageFileChange}
                  className="hidden"
                  id="product-card-image-upload"
                />

                {newProd.cardImage ? (
                  <div className="flex items-center gap-3 bg-stone-900/70 p-2.5 rounded-xl border border-stone-800">
                    <img
                      src={newProd.cardImage}
                      alt="Card Preview"
                      className="w-16 h-16 object-contain rounded-lg bg-stone-950 border border-stone-800 shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <span className="text-[11px] font-semibold text-emerald-400 block">
                        ✓ საჩვენებელი ფოტო დამატებულია
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => cardImageFileInputRef.current?.click()}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-medium transition"
                        >
                          შეცვლა
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewProd((prev) => ({ ...prev, cardImage: "" }))}
                          className="text-[11px] px-2.5 py-1 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-400 font-medium transition"
                        >
                          წაშლა
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => cardImageFileInputRef.current?.click()}
                      className="flex-1 flex items-center justify-center gap-2 border border-dashed border-stone-700 hover:border-emerald-500 rounded-xl px-3 py-2.5 text-xs font-semibold text-stone-300 hover:text-white bg-stone-950/60 hover:bg-stone-900 transition"
                    >
                      <Upload className="w-4 h-4 text-emerald-400" />
                      <span>საჩვენებელი ფოტოს ატვირთვა</span>
                    </button>
                    <input
                      type="text"
                      placeholder="ან ჩასვით ფოტოს URL..."
                      value={newProd.cardImage || ""}
                      onChange={(e) => setNewProd({ ...newProd, cardImage: e.target.value })}
                      className="sm:w-1/2 bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>

              {/* PRIMARY PRODUCT PHOTOS (Base Color) */}
              <div className="p-4 rounded-xl bg-stone-950/70 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-stone-800/60">
                  <div>
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                      <span>ძირითადი ფოტოები (მთავარი ფერი) *</span>
                      {(newProd.images?.length > 0 || newProd.image) && (
                        <span className="text-[11px] text-amber-400 font-normal">
                          ({newProd.images?.length || (newProd.image ? 1 : 0)} ფოტო)
                        </span>
                      )}
                    </label>
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      ატვირთეთ ფოტოები ძირითად ფერში.
                    </span>
                  </div>
                  <div className="flex gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setProductImageMode("file")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        productImageMode === "file"
                          ? "bg-stone-800 text-white font-bold"
                          : "text-stone-400 hover:text-white"
                      }`}
                    >
                      ატვირთვა
                    </button>
                    <button
                      type="button"
                      onClick={() => setProductImageMode("url")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        productImageMode === "url"
                          ? "bg-stone-800 text-white font-bold"
                          : "text-stone-400 hover:text-white"
                      }`}
                    >
                      URL
                    </button>
                  </div>
                </div>

                {/* Base Color Name input */}
                <div className="flex items-center gap-2 bg-stone-900/60 p-2 rounded-lg border border-stone-800/80">
                  <span className="text-[11px] text-stone-400 font-medium whitespace-nowrap">
                    ძირითადი ფერის დასახელება:
                  </span>
                  <input
                    type="text"
                    placeholder="მაგ: კლასიკური ნაცრისფერი"
                    value={newProd.baseColorName || ""}
                    onChange={(e) => setNewProd({ ...newProd, baseColorName: e.target.value })}
                    className="flex-1 bg-stone-950 border border-stone-800 rounded px-2.5 py-1 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Upload from Computer / Phone (supports selecting multiple files) */}
                {productImageMode === "file" ? (
                  <div>
                    <input
                      type="file"
                      ref={productFileInputRef}
                      accept="image/*"
                      multiple
                      onChange={handleProductFileChange}
                      className="hidden"
                      id="product-file-upload"
                    />
                    <div
                      onClick={() => productFileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center border-2 border-dashed border-stone-700 hover:border-amber-500 rounded-2xl p-5 cursor-pointer transition bg-stone-950/60 hover:bg-stone-900 text-center active:scale-[0.99]"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-stone-800 text-amber-400 flex items-center justify-center mb-2 shadow-sm">
                        <Upload className="w-6 h-6" />
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-white block">
                        ძირითადი ფოტოების არჩევა / ატვირთვა
                      </span>
                      <span className="text-[11px] text-stone-400 mt-1 max-w-xs block leading-relaxed">
                        დააჭირეთ აქ ფოტოების ასარჩევად (შესაძლებელია რამდენიმე ერთდროულად)
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          productFileInputRef.current?.click();
                        }}
                        className="mt-3 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-extrabold transition flex items-center gap-1.5 shadow-md"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> ფოტოების არჩევა
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      placeholder="ჩასვით სურათის ლინკი (URL)"
                      value={tempProductUrl}
                      onChange={(e) => setTempProductUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddProductImageUrl();
                        }
                      }}
                      className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-stone-600"
                    />
                    <button
                      type="button"
                      onClick={handleAddProductImageUrl}
                      className="px-3.5 py-2 bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white rounded-xl shrink-0 transition"
                    >
                      + დამატება
                    </button>
                  </div>
                )}

                {/* Uploaded Base Images Gallery Grid Preview */}
                {(newProd.images?.length > 0 || newProd.image) && (
                  <div className="space-y-2 pt-2 border-t border-stone-800/80">
                    <div className="flex items-center justify-between text-[11px] text-stone-400">
                      <span>ატვირთული ძირითადი ფოტოები (პირველია მთავარი):</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {(newProd.images?.length > 0 ? newProd.images : [newProd.image]).map(
                        (img, idx) => (
                          <div
                            key={idx}
                            className={`relative group rounded-xl overflow-hidden border bg-stone-900 transition-all flex flex-col ${
                              idx === 0
                                ? "border-amber-500 ring-2 ring-amber-500/30"
                                : "border-stone-800 hover:border-stone-600"
                            }`}
                          >
                            <div className="relative aspect-square w-full">
                              <img
                                src={img}
                                alt={`Upload ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />

                              {/* Main photo indicator / Action */}
                              {idx === 0 ? (
                                <span className="absolute top-1 left-1 bg-amber-500 text-stone-950 font-black text-[9px] px-1.5 py-0.5 rounded shadow flex items-center gap-0.5">
                                  <Star className="w-2.5 h-2.5 fill-stone-950" /> მთავარი
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSetMainProductImage(idx)}
                                  className="absolute top-1 left-1 bg-black/85 hover:bg-amber-500 hover:text-stone-950 text-white text-[9px] font-bold px-1.5 py-0.5 rounded transition shadow border border-white/20"
                                  title="მთავარ ფოტოდ დაყენება"
                                >
                                  მთავარი
                                </button>
                              )}

                              {/* Delete single image */}
                              <button
                                type="button"
                                onClick={() => handleRemoveProductImage(idx)}
                                className="absolute top-1 right-1 p-1 bg-black/85 hover:bg-red-600 text-white rounded-full transition shadow border border-white/20"
                                title="ფოტოს წაშლა"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )
                      )}

                      {/* Add more button tile */}
                      <button
                        type="button"
                        onClick={() => productFileInputRef.current?.click()}
                        className="rounded-xl border-2 border-dashed border-stone-800 hover:border-amber-500 flex flex-col items-center justify-center p-2 text-stone-400 hover:text-white transition aspect-square bg-stone-950/40 hover:bg-stone-900 active:scale-95"
                        title="მეტი ფოტოს დამატება"
                      >
                        <Plus className="w-5 h-5 mb-1 text-amber-500" />
                        <span className="text-[11px] font-bold">+ დამატება</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* DEDICATED COLOR VARIANTS SECTION */}
              <div className="p-4 rounded-xl bg-stone-950/70 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-stone-800/80">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
                      <Palette className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>სხვა ფერის ვარიანტები</span>
                        {newProd.colorVariants?.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-extrabold">
                            {newProd.colorVariants.length} ფერი
                          </span>
                        )}
                      </h3>
                      <p className="text-[10px] text-stone-400">
                        თუ პროდუქტი არსებობს სხვა ფერშიც (მაგ. მწვანე, ანტრაციტი)
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddColorVariant}
                    className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold rounded-lg transition flex items-center gap-1 shadow-sm active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>+ ფერის დამატება</span>
                  </button>
                </div>

                {/* Variants List */}
                {(!newProd.colorVariants || newProd.colorVariants.length === 0) ? (
                  <div className="p-4 rounded-xl border border-dashed border-stone-800 bg-stone-900/30 text-center">
                    <p className="text-xs text-stone-400">
                      დამატებითი ფერის ვარიანტები ჯერ არ არის.
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1">
                      თუ გაქვთ იგივე პროდუქტი სხვა ფერში, დააჭირეთ „+ ფერის დამატება“-ს და ცალკე აუტვირთეთ ფოტოები.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {newProd.colorVariants.map((variant, vIdx) => (
                      <div
                        key={variant.id || vIdx}
                        className="rounded-xl border border-stone-800 bg-stone-900/90 p-3.5 space-y-3"
                      >
                        {/* Variant Header */}
                        <div className="flex items-center justify-between pb-2 border-b border-stone-800/80">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0 shadow-sm"
                              style={{ backgroundColor: variant.colorHex || "#3b6e4c" }}
                            />
                            <span className="text-xs font-bold text-white">
                              ვარიანტი #{vIdx + 1}: {variant.colorName || "ახალი ფერი"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveColorVariant(variant.id)}
                            className="text-stone-400 hover:text-red-400 text-xs flex items-center gap-1 transition px-2 py-0.5 rounded hover:bg-red-500/10"
                            title="ამ ფერის წაშლა"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>წაშლა</span>
                          </button>
                        </div>

                        {/* Color Name, Hex Swatch, & Price */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="sm:col-span-1">
                            <label className="text-[10px] text-stone-400 block mb-1">
                              ფერის დასახელება:
                            </label>
                            <input
                              type="text"
                              placeholder="მაგ: მწვანე, თეთრი, შავი..."
                              value={variant.colorName || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                const details = findColorDetails(val);
                                handleUpdateColorVariant(variant.id, {
                                  colorName: val,
                                  ...(details?.hex && (!variant.colorHex || variant.colorHex === "#3b6e4c")
                                    ? { colorHex: details.hex }
                                    : {}),
                                });
                              }}
                              className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                            />
                          </div>

                          <div>
                            <label className="text-[10px] text-stone-400 block mb-1">
                              ფერის წერტილი (HEX):
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={variant.colorHex || "#3b6e4c"}
                                onChange={(e) =>
                                  handleUpdateColorVariant(variant.id, { colorHex: e.target.value })
                                }
                                className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
                              />
                              <input
                                type="text"
                                value={variant.colorHex || "#3b6e4c"}
                                onChange={(e) =>
                                  handleUpdateColorVariant(variant.id, { colorHex: e.target.value })
                                }
                                className="flex-1 bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[10px] text-stone-400 block mb-1">
                              ფასი (₾) [არასავალდებულო]:
                            </label>
                            <input
                              type="number"
                              placeholder={`იგივე ფასი (${newProd.price || 0} ₾)`}
                              value={variant.price || ""}
                              onChange={(e) =>
                                handleUpdateColorVariant(variant.id, { price: e.target.value })
                              }
                              className="w-full bg-stone-950 border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                            />
                          </div>
                        </div>

                        {/* Dedicated Photos for this Variant */}
                        <div className="pt-2 border-t border-stone-800/80 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-stone-300 flex items-center gap-1">
                              <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                              ამ ფერის ფოტოები ({variant.images?.length || 0}):
                            </span>

                            {/* Hidden file input for this variant */}
                            <input
                              type="file"
                              id={`var-file-${variant.id}`}
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) => handleVariantFileChange(variant.id, e)}
                            />
                            <button
                              type="button"
                              onClick={() => document.getElementById(`var-file-${variant.id}`)?.click()}
                              className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-white text-[11px] font-bold rounded-lg transition flex items-center gap-1 border border-stone-700"
                            >
                              <Upload className="w-3 h-3 text-amber-400" />
                              + ფოტოს ატვირთვა
                            </button>
                          </div>

                          {/* Photos grid */}
                          {variant.images && variant.images.length > 0 ? (
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 pt-1">
                              {variant.images.map((img, imgIdx) => (
                                <div
                                  key={imgIdx}
                                  className={`relative rounded-lg overflow-hidden border bg-stone-950 group ${
                                    imgIdx === 0
                                      ? "border-amber-500 ring-1 ring-amber-500/40"
                                      : "border-stone-800"
                                  }`}
                                >
                                  <div className="relative aspect-square w-full">
                                    <img
                                      src={img}
                                      alt={`${variant.colorName} ${imgIdx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                    {imgIdx === 0 ? (
                                      <span className="absolute top-1 left-1 bg-amber-500 text-stone-950 font-bold text-[8px] px-1 py-0.2 rounded shadow">
                                        მთავარი
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleSetMainVariantImage(variant.id, imgIdx)}
                                        className="absolute top-1 left-1 bg-black/80 hover:bg-amber-500 hover:text-stone-950 text-white text-[8px] font-bold px-1 py-0.2 rounded shadow transition"
                                        title="მთავარ ფოტოდ დაყენება"
                                      >
                                        მთავარი
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveVariantImage(variant.id, imgIdx)}
                                      className="absolute top-1 right-1 p-0.5 bg-black/80 hover:bg-red-600 text-white rounded-full transition shadow"
                                      title="წაშლა"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              ))}

                              <button
                                type="button"
                                onClick={() => document.getElementById(`var-file-${variant.id}`)?.click()}
                                className="rounded-lg border border-dashed border-stone-800 hover:border-amber-500 flex flex-col items-center justify-center p-1.5 text-stone-400 hover:text-white transition aspect-square bg-stone-950/40"
                              >
                                <Plus className="w-4 h-4 text-amber-500 mb-0.5" />
                                <span className="text-[10px] font-bold">+ დამატება</span>
                              </button>
                            </div>
                          ) : (
                            <div
                              onClick={() => document.getElementById(`var-file-${variant.id}`)?.click()}
                              className="p-3 border border-dashed border-stone-800 hover:border-amber-500/70 rounded-xl bg-stone-950/40 cursor-pointer text-center transition"
                            >
                              <p className="text-[11px] text-stone-400">
                                📷 დააჭირეთ აქ ამ ფერის ფოტოს ასატვირთად
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={handleAddColorVariant}
                      className="w-full py-2 bg-stone-800/80 hover:bg-stone-800 text-stone-300 hover:text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 border border-stone-700/60"
                    >
                      <Plus className="w-4 h-4 text-amber-400" />
                      <span>+ კიდევ ერთი ფერის დამატება</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Dimensions & Weight */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1">ზომები</label>
                  <input
                    placeholder="მაგ: 120 x 35 x 15 სმ"
                    value={newProd.dimensions}
                    onChange={(e) => setNewProd({ ...newProd, dimensions: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400 block mb-1">წონა</label>
                  <input
                    placeholder="მაგ: 145 კგ"
                    value={newProd.weight}
                    onChange={(e) => setNewProd({ ...newProd, weight: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Specs: Grade & Frost */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1">ბეტონის მარკა</label>
                  <input
                    placeholder="B35 (M450)"
                    value={newProd.concreteGrade}
                    onChange={(e) => setNewProd({ ...newProd, concreteGrade: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400 block mb-1">ყინვაგამძლეობა</label>
                  <input
                    placeholder="F300"
                    value={newProd.frostResistance}
                    onChange={(e) => setNewProd({ ...newProd, frostResistance: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* Short & Full Description */}
              <div>
                <label className="text-xs text-stone-400 block mb-1">მოკლე აღწერა</label>
                <input
                  placeholder="მოკლე შეჯამება ბარათისთვის"
                  value={newProd.shortDesc}
                  onChange={(e) => setNewProd({ ...newProd, shortDesc: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-xs text-stone-400 block mb-1">სრული აღწერა</label>
                <textarea
                  placeholder="დეტალური ტექნიკური დანიშნულება"
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  rows={2}
                />
              </div>

              {/* Featured checkbox */}
              <label className="flex items-center gap-3 p-3 bg-stone-950 border border-stone-800 rounded-xl cursor-pointer hover:border-stone-700 transition">
                <input
                  type="checkbox"
                  checked={Boolean(newProd.featured)}
                  onChange={(e) => setNewProd({ ...newProd, featured: e.target.checked })}
                  className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 focus:ring-offset-0 bg-stone-900 border-stone-700 cursor-pointer"
                />
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-200">
                  <Star className={`w-4 h-4 ${newProd.featured ? "text-amber-400 fill-amber-400" : "text-stone-500"}`} />
                  <span>გამორჩეული პროდუქტი (ჩვენება მთავარ გვერდზე)</span>
                </div>
              </label>

              {/* SEO & Google Search Parameters Section */}
              <div className="rounded-2xl border border-stone-800 bg-stone-950/70 overflow-hidden transition-all">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setShowProductSeoPanel((v) => !v)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setShowProductSeoPanel((v) => !v);
                    }
                  }}
                  className="w-full p-4 flex items-center justify-between hover:bg-stone-900/60 transition cursor-pointer select-none"
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
                      <Search className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">SEO & Google პარამეტრები</span>
                        {newProd.metaTitle || newProd.metaDescription ? (
                          <span className="text-[10px] bg-emerald-500/15 text-emerald-400 font-bold px-1.5 py-0.5 rounded border border-emerald-500/30">
                            მორგებულია
                          </span>
                        ) : (
                          <span className="text-[10px] bg-stone-800 text-stone-400 px-1.5 py-0.5 rounded">
                            ავტომატური
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        სათაური, აღწერა, Google Snippet და Rich Data
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isGeneratingSeo}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAutoGenerateProductSEO();
                      }}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition flex items-center gap-1.5 border shadow-sm disabled:opacity-60 cursor-pointer ${
                        seoGenSuccess
                          ? "bg-emerald-600 text-white border-emerald-500"
                          : "bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-stone-950 border-amber-500/30 hover:border-amber-500"
                      }`}
                      title="Gemini AI-ით აღწერებისა და SEO პარამეტრების ავტომატური შევსება"
                    >
                      <Sparkles className={`w-3 h-3 ${isGeneratingSeo ? "animate-spin" : ""}`} />
                      <span>
                        {isGeneratingSeo
                          ? "AI წერს..."
                          : seoGenSuccess
                          ? "✓ შევსებულია!"
                          : "✨ AI ავტო-შევსება"}
                      </span>
                    </button>

                    <div className="p-1 text-stone-400">
                      {showProductSeoPanel ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </div>
                  </div>
                </div>

                {showProductSeoPanel && (
                  <div className="p-4 pt-1 space-y-4 border-t border-stone-800/80">
                    {/* Live Google Search Card Preview */}
                    <div className="bg-stone-900 border border-stone-800/90 rounded-xl p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-stone-400 pb-1.5 border-b border-stone-800">
                        <span className="flex items-center gap-1.5 font-bold text-stone-300">
                          <Globe className="w-3.5 h-3.5 text-blue-400" />
                          Google-ის ძიების გადახედვა (Live SERP Preview)
                        </span>
                        <span className="text-[10px] text-stone-500 font-mono">Live Snippet</span>
                      </div>

                      {/* Google SERP simulation */}
                      <div className="pt-1 space-y-1 font-sans">
                        {/* Breadcrumb URL */}
                        <div className="flex items-center gap-1.5 text-[11px] text-stone-400 overflow-hidden text-ellipsis whitespace-nowrap">
                          <div className="w-4 h-4 rounded-full bg-stone-800 border border-stone-700 flex items-center justify-center text-[9px] font-bold text-amber-400">
                            {(siteSettings?.brandName || "M").charAt(0).toUpperCase()}
                          </div>
                          <span className="text-stone-300">
                            {typeof window !== "undefined" ? window.location.host : "naketobebi.ge"}
                          </span>
                          <span className="text-stone-500">›</span>
                          <span>პროდუქცია</span>
                          <span className="text-stone-500">›</span>
                          <span className="text-stone-400">{newProd.categoryLabel || "კატეგორია"}</span>
                        </div>

                        {/* Blue Title Link */}
                        <h4 className="text-sm font-medium text-blue-400 hover:underline cursor-pointer leading-snug line-clamp-1">
                          {newProd.metaTitle || `${newProd.name || "პროდუქტის დასახელება"} — ${newProd.categoryLabel || "კატეგორია"} | ${siteSettings?.brandName || "MONOLITH"}${siteSettings?.brandSuffix || ".GE"}`}
                        </h4>

                        {/* Rich Snippet Details (Price, Stock) */}
                        <div className="flex items-center gap-2 text-[11px] text-stone-400 flex-wrap">
                          <span className="text-stone-200 font-medium">
                            {newProd.price ? `${newProd.price} ₾` : "ფასი შეთანხმებით"}
                          </span>
                          <span className="text-stone-600">•</span>
                          <span className="text-emerald-400 font-medium">მარაგშია (In Stock)</span>
                          {newProd.sku && (
                            <>
                              <span className="text-stone-600">•</span>
                              <span className="font-mono text-stone-400">SKU: {newProd.sku}</span>
                            </>
                          )}
                        </div>

                        {/* Snippet Description */}
                        <p className="text-xs text-stone-400 leading-relaxed line-clamp-2">
                          {newProd.metaDescription || (newProd.shortDesc || newProd.description || "შეიძინეთ უმაღლესი ხარისხის არქიტექტურული ბეტონის ნაკეთობა მწარმოებლისგან. საუკეთესო ფასი, ევროპული სტანდარტი და მიწოდება მთელ საქართველოში.")}
                        </p>
                      </div>
                    </div>

                    {/* Meta Title */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs text-stone-300 font-bold flex items-center gap-1.5">
                          Meta Title (სათაური Google-ში)
                        </label>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span
                            className={`font-mono font-bold ${
                              (newProd.metaTitle || "").length >= 50 && (newProd.metaTitle || "").length <= 60
                                ? "text-emerald-400"
                                : (newProd.metaTitle || "").length > 60
                                ? "text-red-400"
                                : "text-stone-400"
                            }`}
                          >
                            {(newProd.metaTitle || "").length} / 60
                          </span>
                          {(newProd.metaTitle || "").length >= 50 && (newProd.metaTitle || "").length <= 60 && (
                            <span className="text-emerald-400 text-[10px] font-medium hidden sm:inline">✓ ოპტიმალურია</span>
                          )}
                          {(newProd.metaTitle || "").length > 60 && (
                            <span className="text-red-400 text-[10px] font-medium hidden sm:inline">⚠ გრძელია (&gt;60)</span>
                          )}
                        </div>
                      </div>
                      <input
                        placeholder={`მაგ: ${newProd.name || "მონოლითური საფეხური"} — ფასი და მახასიათებლები | ${siteSettings?.brandName || "MONOLITH"}`}
                        value={newProd.metaTitle || ""}
                        onChange={(e) => setNewProd({ ...newProd, metaTitle: e.target.value })}
                        className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
                      />
                      <span className="text-[10px] text-stone-500 mt-1 block">
                        თუ ცარიელს დატოვებთ, ავტომატურად გამოყენებული იქნება: "{newProd.name || "დასახელება"} — {newProd.categoryLabel || "კატეგორია"}"
                      </span>
                    </div>

                    {/* Meta Description */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs text-stone-300 font-bold">
                          Meta Description (აღწერა ძიების შედეგებში)
                        </label>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span
                            className={`font-mono font-bold ${
                              (newProd.metaDescription || "").length >= 130 && (newProd.metaDescription || "").length <= 160
                                ? "text-emerald-400"
                                : (newProd.metaDescription || "").length > 160
                                ? "text-red-400"
                                : "text-stone-400"
                            }`}
                          >
                            {(newProd.metaDescription || "").length} / 160
                          </span>
                          {(newProd.metaDescription || "").length >= 130 && (newProd.metaDescription || "").length <= 160 && (
                            <span className="text-emerald-400 text-[10px] font-medium hidden sm:inline">✓ იდეალურია</span>
                          )}
                          {(newProd.metaDescription || "").length > 160 && (
                            <span className="text-red-400 text-[10px] font-medium hidden sm:inline">⚠ გრძელია (&gt;160)</span>
                          )}
                        </div>
                      </div>
                      <textarea
                        rows={3}
                        placeholder="მაგ: შეიძინეთ უმაღლესი ხარისხის ბეტონის ნაკეთობა. მარკა B35, ყინვაგამძლეობა F300, ოფიციალური გარანტია და მიწოდება მთელ საქართველოში."
                        value={newProd.metaDescription || ""}
                        onChange={(e) => setNewProd({ ...newProd, metaDescription: e.target.value })}
                        className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 leading-relaxed"
                      />
                      <span className="text-[10px] text-stone-500 mt-1 block">
                        Google-ის რეკომენდებული სიგრძეა 130-დან 160 სიმბოლომდე.
                      </span>
                    </div>

                    {/* Meta Keywords */}
                    <div>
                      <label className="text-xs text-stone-300 font-bold block mb-1">
                        საძიებო საკვანძო სიტყვები (Meta Keywords)
                      </label>
                      <input
                        placeholder="მაგ: ბეტონის საფეხური, ეზოს ფილა, არქიტექტურული ბეტონი, ფასი თბილისი"
                        value={newProd.metaKeywords || ""}
                        onChange={(e) => setNewProd({ ...newProd, metaKeywords: e.target.value })}
                        className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
                      />
                      <span className="text-[10px] text-stone-500 mt-1 block">
                        გამოყავით მძიმეებით (,) საძიებო ფრაზები.
                      </span>
                    </div>

                    {/* SKU & OG Image */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-stone-300 font-bold block mb-1">
                          უნიკალური არტიკული (SKU)
                        </label>
                        <input
                          placeholder="მაგ: MNL-STP-120"
                          value={newProd.sku || ""}
                          onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                          className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white font-mono placeholder-stone-600 focus:outline-none focus:border-amber-500"
                        />
                        <span className="text-[10px] text-stone-500 mt-0.5 block">
                          Google Shopping & Rich Snippets ინდექსირებისთვის
                        </span>
                      </div>

                      <div>
                        <label className="text-xs text-stone-300 font-bold block mb-1">
                          სოც. ქსელის სურათი (OG Image URL)
                        </label>
                        <input
                          placeholder="თუ ცარიელია, გამოიყენება პირველი ფოტო"
                          value={newProd.metaImage || ""}
                          onChange={(e) => setNewProd({ ...newProd, metaImage: e.target.value })}
                          className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
                        />
                        <span className="text-[10px] text-stone-500 mt-0.5 block">
                          Facebook, WhatsApp, LinkedIn გაზიარებისას
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-white hover:bg-stone-200 text-stone-950 font-bold py-3 rounded-xl text-sm transition shadow-md"
              >
                {editingProductId ? "ცვლილებების შენახვა" : "პროდუქტის დამატება"}
              </button>
            </form>

            {/* Right Column: Existing Products List */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs text-stone-400 font-bold uppercase tracking-wider">
                  არსებული პროდუქცია ({products.length})
                </span>
              </div>

              {products.map((item) => (
                <div
                  key={item.id}
                  className="bg-stone-900 border border-stone-800 p-4 rounded-2xl flex items-center justify-between gap-4 hover:border-stone-700 transition"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative flex-shrink-0">
                      <img
                        src={item.images?.[0] || item.image}
                        alt={item.name}
                        className="w-16 h-16 object-cover rounded-xl bg-stone-800 border border-stone-700"
                      />
                      {item.images && item.images.length > 1 && (
                        <span className="absolute -bottom-1 -right-1 bg-stone-950/90 border border-stone-700 text-amber-400 text-[10px] font-bold px-1.5 py-0.2 rounded-md shadow flex items-center gap-0.5">
                          <ImageIcon className="w-2.5 h-2.5" />
                          {item.images.length}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] bg-stone-800 text-stone-300 px-2 py-0.5 rounded font-medium">
                          {item.categoryLabel}
                        </span>
                        {item.featured && (
                          <span className="text-[10px] bg-amber-500/15 border border-amber-500/30 text-amber-400 px-2 py-0.5 rounded font-bold flex items-center gap-1">
                            <Star className="w-2.5 h-2.5 fill-amber-400" />
                            რჩეული
                          </span>
                        )}
                        {item.metaTitle || item.metaDescription ? (
                          <span className="text-[10px] bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-2 py-0.5 rounded font-bold flex items-center gap-1" title="მორგებული SEO ჩაწერილია">
                            <Search className="w-2.5 h-2.5" />
                            SEO ✓
                          </span>
                        ) : (
                          <span className="text-[10px] bg-stone-800 text-stone-400 px-1.5 py-0.5 rounded font-medium flex items-center gap-1" title="ავტომატური SEO">
                            <Search className="w-2.5 h-2.5" />
                            SEO ავტო
                          </span>
                        )}
                        <h4 className="font-bold text-white text-sm sm:text-base truncate">
                          {item.name}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-white font-extrabold text-sm">
                          {item.price ? `${item.price} ₾` : "ფასი შეთანხმებით"}
                        </span>
                        {item.priceUnit && (
                          <span className="text-xs text-stone-400">{item.priceUnit}</span>
                        )}
                      </div>
                      <p className="text-xs text-stone-400 mt-1 truncate">
                        {item.dimensions} • {item.weight}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => updateProduct(item.id, { featured: !item.featured })}
                      className={`p-2 rounded-lg transition ${
                        item.featured
                          ? "text-amber-400 bg-amber-500/15 hover:bg-amber-500/25"
                          : "text-stone-500 hover:text-stone-300 hover:bg-stone-800"
                      }`}
                      title={item.featured ? "მონიშნულია რჩეულად — დააჭირეთ მოსახსნელად" : "მონიშნეთ როგორც რჩეული (მთავარ გვერდზე ჩვენება)"}
                    >
                      <Star className={`w-4 h-4 ${item.featured ? "fill-amber-400" : ""}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        startEditProduct(item);
                        setShowProductSeoPanel(true);
                      }}
                      className="p-2 text-stone-400 hover:text-amber-400 hover:bg-stone-800 rounded-lg transition"
                      title="SEO & Google პარამეტრების მართვა"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => startEditProduct(item)}
                      className="p-2 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition"
                      title="რედაქტირება"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`წავშალოთ პროდუქტი "${item.name}"?`)) {
                          deleteProduct(item.id);
                        }
                      }}
                      className="p-2 text-stone-400 hover:text-red-400 hover:bg-stone-800 rounded-lg transition"
                      title="წაშლა"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORIES */}
        {tab === "categories" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Form */}
            <form
              onSubmit={handleSaveCategory}
              className="lg:col-span-5 bg-stone-900 border border-stone-800 p-6 rounded-2xl space-y-4 h-fit sticky top-24"
            >
              <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                <h2 className="font-bold text-white flex items-center gap-2 text-base">
                  {editingCategoryId ? (
                    <>
                      <Edit2 className="w-4 h-4 text-amber-400" />
                      <span>კატეგორიის რედაქტირება</span>
                    </>
                  ) : (
                    <>
                      <FolderPlus className="w-4 h-4 text-white" />
                      <span>ახალი კატეგორიის დამატება</span>
                    </>
                  )}
                </h2>
                {editingCategoryId && (
                  <button
                    type="button"
                    onClick={cancelEditCategory}
                    className="text-xs text-stone-400 hover:text-white"
                  >
                    გაუქმება
                  </button>
                )}
              </div>

              <div>
                <label className="text-xs text-stone-400 block mb-1 font-medium">
                  სრული სათაური *
                </label>
                <input
                  required
                  placeholder="მაგ: მონოლითური საფეხურები"
                  value={newCat.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    const autoSlug =
                      !editingCategoryId && !newCat.id
                        ? val
                            .toLowerCase()
                            .replace(/[^a-z0-9]/gi, "-")
                            .replace(/-+/g, "-")
                        : newCat.id;
                    setNewCat({
                      ...newCat,
                      title: val,
                      label: newCat.label || val,
                      id: autoSlug,
                    });
                  }}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-stone-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    მოკლე იარლიყი (Tab) *
                  </label>
                  <input
                    required
                    placeholder="მაგ: საფეხურები"
                    value={newCat.label}
                    onChange={(e) => setNewCat({ ...newCat, label: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    იდენტიფიკატორი (ID/Slug)
                  </label>
                  <input
                    placeholder="მაგ: steps"
                    value={newCat.id}
                    onChange={(e) =>
                      setNewCat({
                        ...newCat,
                        id: e.target.value.toLowerCase().replace(/\s+/g, "-"),
                      })
                    }
                    disabled={!!editingCategoryId}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-stone-400 block mb-1 font-medium">
                  ბეიჯი / მინიშნება (არასავალდებულო)
                </label>
                <input
                  placeholder="მაგ: პრემიუმ არქიტექტურა"
                  value={newCat.badge}
                  onChange={(e) => setNewCat({ ...newCat, badge: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              {/* Category Image */}
              <div className="p-4 rounded-xl bg-stone-950/70 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                    <span>კატეგორიის ქავერი / სურათი</span>
                  </label>
                  <div className="flex gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCatImageMode("file")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        catImageMode === "file"
                          ? "bg-stone-800 text-white font-bold"
                          : "text-stone-400 hover:text-white"
                      }`}
                    >
                      ატვირთვა
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatImageMode("url")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        catImageMode === "url"
                          ? "bg-stone-800 text-white font-bold"
                          : "text-stone-400 hover:text-white"
                      }`}
                    >
                      URL
                    </button>
                  </div>
                </div>

                {catImageMode === "file" ? (
                  <div>
                    <input
                      type="file"
                      ref={catFileInputRef}
                      accept="image/*"
                      onChange={handleCatFileChange}
                      className="hidden"
                      id="category-file-upload"
                    />
                    <label
                      htmlFor="category-file-upload"
                      className="flex flex-col items-center justify-center border-2 border-dashed border-stone-700 hover:border-stone-500 rounded-xl p-4 cursor-pointer transition bg-stone-900/50 hover:bg-stone-900 text-center"
                    >
                      <Upload className="w-6 h-6 text-stone-400 mb-2" />
                      <span className="text-xs font-bold text-white">
                        დააჭირეთ სურათის ასარჩევად
                      </span>
                      <span className="text-[11px] text-stone-400 mt-0.5">
                        კომპიუტერიდან ან ტელეფონიდან
                      </span>
                    </label>
                  </div>
                ) : (
                  <div>
                    <input
                      placeholder="ჩასვით სურათის პირდაპირი ბმული (URL)"
                      value={newCat.image}
                      onChange={(e) => setNewCat({ ...newCat, image: e.target.value })}
                      className="w-full bg-stone-900 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-white"
                    />
                  </div>
                )}

                {newCat.image && (
                  <div className="relative mt-2 rounded-xl overflow-hidden border border-stone-700 aspect-video bg-black/40">
                    <img
                      src={newCat.image}
                      alt="Category Preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setNewCat({ ...newCat, image: "" });
                        if (catFileInputRef.current) catFileInputRef.current.value = "";
                      }}
                      className="absolute top-2 right-2 p-1.5 bg-black/75 hover:bg-red-600 text-white rounded-full transition shadow-md"
                      title="სურათის წაშლა"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <span className="absolute bottom-2 left-2 text-[10px] bg-black/70 text-white px-2 py-0.5 rounded backdrop-blur">
                      ქავერი არჩეულია
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs text-stone-400 block mb-1">მოკლე აღწერა</label>
                <textarea
                  placeholder="რას მოიცავს ეს კატეგორია..."
                  value={newCat.description}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  rows={2}
                />
              </div>

              <button
                type="submit"
                className="w-full bg-white hover:bg-stone-200 text-stone-950 font-bold py-3 rounded-xl text-sm transition shadow-md"
              >
                {editingCategoryId ? "ცვლილებების შენახვა" : "კატეგორიის დამატება"}
              </button>
            </form>

            {/* Right Column: Existing Categories List */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs text-stone-400 font-bold uppercase tracking-wider">
                  აქტიური კატეგორიები ({(categories || []).length})
                </span>
              </div>

              {(categories || []).map((cat) => {
                const prodCount = products.filter((p) => p.category === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className="bg-stone-900 border border-stone-800 p-4 rounded-2xl flex items-center justify-between gap-4 hover:border-stone-700 transition"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {cat.image ? (
                        <img
                          src={cat.image}
                          alt={cat.title}
                          className="w-16 h-16 object-cover rounded-xl flex-shrink-0 bg-stone-800 border border-stone-700"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-xl flex-shrink-0 bg-stone-800 border border-stone-700 flex items-center justify-center text-stone-500">
                          <Layers className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-base truncate">
                            {cat.title}
                          </h4>
                          <span className="text-[10px] bg-stone-800 text-stone-400 font-mono px-2 py-0.5 rounded">
                            {cat.id}
                          </span>
                        </div>
                        <p className="text-xs text-amber-400 mt-0.5 font-medium">
                          იარლიყი: {cat.label} • {prodCount} პროდუქტი
                        </p>
                        {cat.description && (
                          <p className="text-xs text-stone-400 mt-1 line-clamp-1">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => startEditCategory(cat)}
                        className="p-2 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition"
                        title="რედაქტირება"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCategory(cat.id, cat.title)}
                        className="p-2 text-stone-400 hover:text-red-400 hover:bg-stone-800 rounded-lg transition"
                        title="წაშლა"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: COMPLETED PROJECTS */}
        {tab === "projects" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Form */}
            <form
              onSubmit={handleSaveProject}
              className="lg:col-span-5 bg-stone-900 border border-stone-800 p-6 rounded-2xl space-y-4 h-fit sticky top-24"
            >
              <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                <h2 className="font-bold text-white flex items-center gap-2 text-base">
                  {editingProjectId ? (
                    <>
                      <Edit2 className="w-4 h-4 text-amber-400" />
                      <span>პროექტის რედაქტირება</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-white" />
                      <span>ახალი პროექტის დამატება</span>
                    </>
                  )}
                </h2>
                {editingProjectId && (
                  <button
                    type="button"
                    onClick={cancelEditProject}
                    className="text-xs text-stone-400 hover:text-white"
                  >
                    გაუქმება
                  </button>
                )}
              </div>

              <div>
                <label className="text-xs text-stone-400 block mb-1 font-medium">
                  პროექტის სათაური *
                </label>
                <input
                  required
                  placeholder="მაგ: სასტუმრო კომპლექსის ტერასა"
                  value={newProj.title}
                  onChange={(e) => setNewProj({ ...newProj, title: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-stone-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    ლოკაცია *
                  </label>
                  <input
                    required
                    placeholder="მაგ: ბათუმი"
                    value={newProj.location}
                    onChange={(e) => setNewProj({ ...newProj, location: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">წელი</label>
                  <input
                    required
                    placeholder="2024"
                    value={newProj.year}
                    onChange={(e) => setNewProj({ ...newProj, year: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    დამკვეთი / ობიექტი
                  </label>
                  <input
                    placeholder="მაგ: Silk Road Group"
                    value={newProj.client}
                    onChange={(e) => setNewProj({ ...newProj, client: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    შესრულების ვადა
                  </label>
                  <input
                    placeholder="მაგ: 35 კალენდარული დღე"
                    value={newProj.duration}
                    onChange={(e) => setNewProj({ ...newProj, duration: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    შესრულებული მოცულობა
                  </label>
                  <input
                    placeholder="მაგ: 650 მ² ფილები"
                    value={newProj.scope}
                    onChange={(e) => setNewProj({ ...newProj, scope: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    ბეტონის მარკა
                  </label>
                  <input
                    placeholder="მაგ: B40 W8 F300"
                    value={newProj.concreteGrade}
                    onChange={(e) => setNewProj({ ...newProj, concreteGrade: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              {/* PROJECT IMAGE UPLOAD ZONE (Multi-image from Computer/Phone or URL) */}
              <div className="p-4 rounded-xl bg-stone-950/70 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                    <span>პროექტის ფოტოები *</span>
                    {(newProj.images?.length > 0 || newProj.image) && (
                      <span className="text-[11px] text-amber-400 font-normal">
                        ({newProj.images?.length || (newProj.image ? 1 : 0)} ფოტო)
                      </span>
                    )}
                  </label>
                  <div className="flex gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setProjectImageMode("file")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        projectImageMode === "file"
                          ? "bg-stone-800 text-white font-bold"
                          : "text-stone-400 hover:text-white"
                      }`}
                    >
                      კომპიუტერიდან / ტელეფონიდან
                    </button>
                    <button
                      type="button"
                      onClick={() => setProjectImageMode("url")}
                      className={`px-2.5 py-1 rounded-md transition ${
                        projectImageMode === "url"
                          ? "bg-stone-800 text-white font-bold"
                          : "text-stone-400 hover:text-white"
                      }`}
                    >
                      URL
                    </button>
                  </div>
                </div>

                {projectImageMode === "file" ? (
                  <div>
                    <input
                      type="file"
                      ref={projectFileInputRef}
                      accept="image/*"
                      multiple
                      onChange={handleProjectFileChange}
                      className="hidden"
                      id="project-file-upload"
                    />
                    <div
                      onClick={() => projectFileInputRef.current?.click()}
                      className="flex flex-col items-center justify-center border-2 border-dashed border-stone-700 hover:border-amber-500 rounded-2xl p-5 cursor-pointer transition bg-stone-950/60 hover:bg-stone-900 text-center active:scale-[0.99]"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-stone-800 text-amber-400 flex items-center justify-center mb-2 shadow-sm">
                        <Upload className="w-6 h-6" />
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-white block">
                        პროექტის ფოტოების ატვირთვა
                      </span>
                      <span className="text-[11px] text-stone-400 mt-1 max-w-xs block leading-relaxed">
                        დააჭირეთ აქ გალერეიდან ან კამერიდან ფოტოების ასარჩევად
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          projectFileInputRef.current?.click();
                        }}
                        className="mt-3 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-extrabold transition flex items-center gap-1.5 shadow-md"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> ფოტოების არჩევა
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      placeholder="ჩასვით სურათის პირდაპირი ბმული (URL)"
                      value={tempProjectUrl}
                      onChange={(e) => setTempProjectUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddProjectImageUrl();
                        }
                      }}
                      className="flex-1 bg-stone-900 border border-stone-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-stone-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddProjectImageUrl}
                      className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-white text-xs font-semibold rounded-xl transition"
                    >
                      დამატება
                    </button>
                  </div>
                )}

                {/* Previews Grid */}
                {((newProj.images && newProj.images.length > 0) || newProj.image) && (
                  <div className="space-y-2 pt-1">
                    <span className="text-[10px] text-stone-400 block font-medium">
                      ატვირთული ფოტოები (პირველი ფოტო არის მთავარი ქავერი):
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(newProj.images?.length > 0
                        ? newProj.images
                        : [newProj.image]
                      ).map((imgUrl, idx) => (
                        <div
                          key={idx}
                          className={`relative group rounded-lg overflow-hidden border aspect-video bg-black/40 ${
                            idx === 0
                              ? "border-amber-400 ring-1 ring-amber-400"
                              : "border-stone-700 hover:border-stone-500"
                          }`}
                        >
                          <img
                            src={imgUrl}
                            alt={`Preview ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/60 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 p-1">
                            {idx !== 0 && (
                              <button
                                type="button"
                                onClick={() => handleSetMainProjectImage(idx)}
                                title="მთავარ ფოტოდ დაყენება"
                                className="p-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded shadow font-bold text-[10px]"
                              >
                                <Star className="w-3.5 h-3.5 fill-current" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveProjectImage(idx)}
                              title="ფოტოს წაშლა"
                              className="p-1.5 bg-red-600 hover:bg-red-500 text-white rounded shadow"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {idx === 0 && (
                            <span className="absolute bottom-1 left-1 text-[9px] bg-amber-400 text-stone-950 font-bold px-1.5 py-0.5 rounded shadow">
                              ქავერი
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs text-stone-400 block mb-1">
                  პროექტის ზოგადი აღწერა
                </label>
                <textarea
                  placeholder="მოკლე შესავალი პროექტის შესახებ..."
                  value={newProj.description}
                  onChange={(e) => setNewProj({ ...newProj, description: e.target.value })}
                  className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    საინჟინრო გამოწვევა
                  </label>
                  <textarea
                    placeholder="რა სირთულეები და მოთხოვნები ჰქონდა ობიექტს..."
                    value={newProj.challenge}
                    onChange={(e) => setNewProj({ ...newProj, challenge: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                    rows={2}
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-400 block mb-1 font-medium">
                    მიღებული გადაწყვეტა (როგორ გაკეთდა)
                  </label>
                  <textarea
                    placeholder="როგორ გადაიჭრა საინჟინრო მეთოდოლოგიით..."
                    value={newProj.solution}
                    onChange={(e) => setNewProj({ ...newProj, solution: e.target.value })}
                    className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white"
                    rows={2}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-white hover:bg-stone-200 text-stone-950 font-bold py-3 rounded-xl text-sm transition shadow-md"
              >
                {editingProjectId ? "ცვლილებების შენახვა" : "პროექტის დამატება"}
              </button>
            </form>

            {/* Right Column: Existing Projects List */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs text-stone-400 font-bold uppercase tracking-wider">
                  შესრულებული სამუშაოები ({projects.length})
                </span>
              </div>

              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="bg-stone-900 border border-stone-800 p-4 rounded-2xl flex items-center justify-between gap-4 hover:border-stone-700 transition"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative flex-shrink-0">
                      <img
                        src={proj.images?.[0] || proj.image}
                        alt={proj.title}
                        className="w-16 h-16 object-cover rounded-xl bg-stone-800 border border-stone-700"
                      />
                      {proj.images && proj.images.length > 1 && (
                        <span className="absolute -bottom-1 -right-1 bg-stone-950/90 border border-stone-700 text-amber-400 text-[10px] font-bold px-1.5 py-0.2 rounded-md shadow flex items-center gap-0.5">
                          <ImageIcon className="w-2.5 h-2.5" />
                          {proj.images.length}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-white text-sm sm:text-base truncate">
                        {proj.title}
                      </h4>
                      <p className="text-xs text-amber-400 mt-0.5 font-medium">
                        {proj.location} • {proj.year} {proj.client ? `• ${proj.client}` : ""}
                      </p>
                      <p className="text-xs text-stone-400 mt-1 truncate">
                        მოცულობა: {proj.scope}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Link
                      to={`/portfolio/${proj.id}`}
                      target="_blank"
                      className="p-2 text-stone-400 hover:text-amber-400 hover:bg-stone-800 rounded-lg transition"
                      title="სრული გვერდის ნახვა"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => startEditProject(proj)}
                      className="p-2 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition"
                      title="რედაქტირება"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`წავშალოთ პროექტი "${proj.title}"?`)) {
                          deleteProject(proj.id);
                        }
                      }}
                      className="p-2 text-stone-400 hover:text-red-400 hover:bg-stone-800 rounded-lg transition"
                      title="წაშლა"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: INQUIRIES */}
        {tab === "inquiries" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2">
              <span className="text-xs text-stone-400 font-bold uppercase tracking-wider">
                მომხმარებელთა მოთხოვნები & AI ჩატები ({groupedInquiries.length})
              </span>
              {groupedInquiries.some((i) => i.isHotLead) && (
                <span className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/30 px-3 py-1 rounded-full animate-pulse">
                  🔥 დასაკავშირებელი (ყიდვა სურს): {groupedInquiries.filter((i) => i.isHotLead).length}
                </span>
              )}
            </div>

            {groupedInquiries.length === 0 ? (
              <div className="text-center py-16 bg-stone-900 border border-stone-800 rounded-2xl">
                <p className="text-stone-400">შემოსული მოთხოვნები ჯერ არ არის</p>
              </div>
            ) : (
              groupedInquiries.map((inq) => (
                <div
                  key={inq.id}
                  className={`p-5 rounded-2xl space-y-3 border transition ${
                    inq.isHotLead
                      ? "bg-gradient-to-br from-rose-950/35 via-stone-900 to-stone-900 border-rose-500/60 shadow-lg shadow-rose-500/10"
                      : "bg-stone-900 border-stone-800"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-white text-base">{inq.name}</h4>
                        {inq.isHotLead && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-rose-500 text-white shadow-sm shadow-rose-500/30 animate-pulse">
                            🔥 ამას დაუკავშირდი (ყიდვა სურს)
                          </span>
                        )}
                        {inq.isAiChat && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                            <Sparkles className="w-3 h-3" />
                            AI ჩატი ({inq.turns.length} შეკითხვა)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                        <a
                          href={`tel:${inq.phone}`}
                          className="text-sm font-semibold text-amber-400 hover:underline inline-block"
                        >
                          ტელ: {inq.phone}
                        </a>
                        {inq.email && (
                          <a
                            href={`mailto:${inq.email}`}
                            className="text-xs text-stone-300 hover:text-white hover:underline inline-block"
                          >
                            ელფოსტა: {inq.email}
                          </a>
                        )}
                      </div>
                      {inq.productName && (
                        <p className="text-xs text-blue-400 mt-1">
                          დაინტერესებული პროდუქტი: <strong>{inq.productName}</strong>
                        </p>
                      )}
                      {!inq.isAiChat && inq.source && (
                        <span className="text-[10px] text-stone-400 block mt-0.5">
                          წყარო: {inq.source}
                        </span>
                      )}
                      {!inq.isAiChat && inq.comment && (
                        <p className="text-xs text-stone-300 mt-2 bg-stone-950 p-3 rounded-xl border border-stone-800 leading-relaxed">
                          {inq.comment}
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-stone-500 font-mono shrink-0">
                      {inq.latestAt
                        ? new Date(inq.latestAt).toLocaleString("ka-GE")
                        : ""}
                    </span>
                  </div>

                  {/* AI Chat Conversation Thread */}
                  {inq.isAiChat && (
                    <div className="bg-stone-950 border border-stone-800 rounded-xl p-3.5 space-y-2.5 max-h-72 overflow-y-auto">
                      {inq.turns.length === 0 ? (
                        <p className="text-xs text-stone-500 italic">
                          კლიენტმა შეავსო საკონტაქტო ფორმა და გახსნა AI ჩატი (შეკითხვა ჯერ არ დაუსვამს).
                        </p>
                      ) : (
                        inq.turns.map((turn, tIdx) => (
                          <div key={tIdx} className="space-y-1.5 border-b border-stone-800/70 last:border-0 pb-2 last:pb-0">
                            {turn.userMessage && (
                              <div
                                className={`text-xs rounded-lg px-2 py-1 ${
                                  turn.isHotTurn
                                    ? "bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold"
                                    : "text-amber-300"
                                }`}
                              >
                                <span className="font-bold text-stone-400 mr-1.5">კლიენტი:</span>
                                <span>{turn.userMessage}</span>
                                {turn.isHotTurn && (
                                  <span className="ml-2 text-[10px] bg-rose-500 text-white px-1.5 py-0.5 rounded font-bold">
                                    ყიდვის სურვილი
                                  </span>
                                )}
                              </div>
                            )}
                            {turn.assistantReply && (
                              <div className="text-xs text-stone-300 leading-relaxed whitespace-pre-wrap">
                                <span className="font-bold text-emerald-400 mr-1.5">AI:</span>
                                <span>{turn.assistantReply}</span>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* LAZY LOADED ADMIN TABS */}
        <Suspense fallback={<AdminTabLoader />}>
          {tab === "homeSections" && <HomeSectionsManager />}
          {tab === "seo" && <SEOManager />}
          {tab === "calculator" && <CalculatorManager />}
          {tab === "settings" && <SiteSettingsManager />}
        </Suspense>
      </div>
    </div>
  );
}
