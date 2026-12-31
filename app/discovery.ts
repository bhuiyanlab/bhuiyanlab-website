export const base = "https://bhuiyanlab.com";
export type Entry = {
  slug: string;
  name: string;
  intro: string;
  platform?: string;
  price?: number | null;
  version?: string;
  bytes?: number;
  id?: string;
  points?: string[];
  brief?: string;
};
export const services: Entry[] = [
  {
    slug: "website-development",
    name: "Website development",
    intro:
      "Plan a custom website or client portal with BhuiyanLab in Bangladesh. Start with the task a visitor needs to complete, from requesting a quote to tracking an invoice.",
    points: [
      "For a service business, map each service to a clear enquiry route and decide who follows up.",
      "For a client portal, define which invoices, files and status updates each customer can access.",
      "Before launch, review the main journey on a phone and test the form with a real business example.",
    ],
    brief:
      "Send your current site, the pages you need and one task you want customers to complete faster.",
  },
  {
    slug: "mobile-app-development",
    name: "Android and iOS app development",
    intro:
      "Turn a mobile workflow into an app prototype. Decide what needs to work offline, which devices matter and how people will receive updates.",
    points: [
      "For field teams, identify what must still work when the network drops and how changes should sync.",
      "For customers, start with one complete task, such as booking a service or tracking an order.",
      "List the permissions and device features the app genuinely needs, such as camera access for scanning a code.",
    ],
    brief:
      "Tell us your target devices, main user task and whether you need public distribution or an internal release.",
  },
  {
    slug: "custom-business-software",
    name: "Custom business software",
    intro:
      "Replace repeated spreadsheet work with inventory, reporting and internal tools designed around how your team handles daily operations.",
    points: [
      "Map the path from receiving stock to recording a sale and handling a return.",
      "Decide who can change prices, approve corrections and view financial reports.",
      "Compare the first report against a known business day before moving over historical records.",
    ],
    brief:
      "Share an anonymized example of a report, your team size and the most time-consuming manual step.",
  },
  {
    slug: "managed-ecommerce",
    name: "Managed ecommerce websites",
    intro:
      "Run a branded online store with managed hosting, updates and support. Explore how a product moves from listing to checkout and delivery.",
    points: [
      "Prepare a small sample catalogue with product variants, accurate prices and stock status.",
      "Choose delivery regions, shipping fees and the payment providers approved for your business.",
      "Test a successful order, a cancellation and a refund before opening checkout to customers.",
    ],
    brief:
      "Tell us the number of products, your delivery area and which payment providers you already use.",
  },
];
export type Config = {
  title: string;
  description: string;
  google: string;
  bing: string;
  profiles: string;
  overrides: Record<string, { title: string; description: string }>;
};
export const defaults: Config = {
  title: "BhuiyanLab | Web, Mobile App & Software Development in Bangladesh",
  description:
    "Explore custom websites, mobile apps, business software and managed online stores from BhuiyanLab in Bangladesh. Compare prices or request a project quote.",
  google: "",
  bing: "",
  profiles: "",
  overrides: {},
};
export function metaFor(c: Config, e?: Entry) {
  const custom = e ? c.overrides?.[e.slug] : c;
  return {
    title:
      custom?.title?.trim() ||
      (e
        ? e.name +
          (e.platform ? " for " + e.platform : "") +
          (e.version ? " v" + e.version : "") +
          " | BhuiyanLab"
        : defaults.title),
    description:
      custom?.description?.trim() ||
      e?.intro.slice(0, 160) ||
      defaults.description,
    url: base + (e ? "/explore/" + e.slug : "/"),
  };
}
type Row = {
  id: string;
  title: string;
  description: string;
  platform?: string;
  price?: number | null;
  version?: string;
  bytes?: number;
};
export function entries(offers: Row[], apps: Row[]): Entry[] {
  return [
    ...services,
    ...offers.map((o) => ({
      ...o,
      name: o.title,
      intro: o.description,
      slug: "offer-" + o.id,
    })),
    ...apps.map((o) => ({
      ...o,
      name: o.title,
      intro: o.description,
      price: 0,
      slug: "app-" + o.id,
    })),
  ];
}
