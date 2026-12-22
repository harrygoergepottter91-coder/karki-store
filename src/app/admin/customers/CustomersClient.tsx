"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Users,
  Search,
  MessageCircle,
  Mail,
  Phone,
  Download,
  Copy,
  Check,
  Sparkles,
  UserCheck,
  Repeat,
  Clock3,
  Contact,
} from "lucide-react";

export type CustomerRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  isRegistered: boolean;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  location: string;
};

type SegmentKey = "all" | "repeat" | "inactive" | "whatsapp";

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

const CAMPAIGN_PRESETS = [
  {
    label: "Restock Alert",
    text: "Hey {first_name}! KARKI just restocked our best-selling gadgets & power banks. Check them out before they sell out again: https://karki.store/shop",
  },
  {
    label: "Win-Back Offer",
    text: "Yo {first_name}, we miss you at KARKI! Come grab your next everyday tech upgrade with free campus pickup at Arcade: https://karki.store/shop",
  },
  {
    label: "VIP Check-In",
    text: "Hey {first_name}, thanks for shopping with KARKI! Let us know if you need any charger, audio, or gadget plug this week.",
  },
];

function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function personalizeMessage(template: string, customer: CustomerRecord): string {
  const fullName = customer.name || "there";
  const firstName = fullName.split(" ")[0] || "there";
  return template
    .replaceAll("{name}", fullName)
    .replaceAll("{first_name}", firstName);
}

export default function CustomersClient({
  customers,
}: {
  customers: CustomerRecord[];
}) {
  const [search, setSearch] = useState("");
  const [segment, setSegment] = useState<SegmentKey>("all");
  const [campaignText, setCampaignText] = useState(CAMPAIGN_PRESETS[0].text);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [copiedNotice, setCopiedNotice] = useState("");

  const nowMs = Date.now();
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

  const stats = useMemo(() => {
    const withWhatsApp = customers.filter((c) => Boolean(c.phone)).length;
    const repeatBuyers = customers.filter((c) => c.orderCount >= 2).length;
    const inactiveBuyers = customers.filter((c) => {
      if (!c.lastOrderAt || c.orderCount === 0) return false;
      return nowMs - new Date(c.lastOrderAt).getTime() >= fourteenDaysMs;
    }).length;

    return {
      total: customers.length,
      withWhatsApp,
      repeatBuyers,
      inactiveBuyers,
    };
  }, [customers, nowMs, fourteenDaysMs]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();

    return customers.filter((c) => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.location.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (segment === "repeat") return c.orderCount >= 2;
      if (segment === "whatsapp") return Boolean(c.phone);
      if (segment === "inactive") {
        if (!c.lastOrderAt || c.orderCount === 0) return false;
        return nowMs - new Date(c.lastOrderAt).getTime() >= fourteenDaysMs;
      }

      return true;
    });
  }, [customers, search, segment, nowMs, fourteenDaysMs]);

  const showToast = (msg: string) => {
    setCopiedNotice(msg);
    setTimeout(() => setCopiedNotice(""), 2600);
  };

  const handleCopyEmails = async () => {
    const emails = Array.from(
      new Set(filteredCustomers.map((c) => c.email).filter(Boolean))
    );
    if (emails.length === 0) {
      showToast("No emails in this filter.");
      return;
    }
    await navigator.clipboard.writeText(emails.join(", "));
    showToast(`Copied ${emails.length} email addresses!`);
  };

  const handleExportCsv = () => {
    const headers = [
      "Name",
      "Phone",
      "Email",
      "Account Type",
      "Orders",
      "Total Spent (NGN)",
      "Last Order Date",
      "Location",
    ];

    const rows = filteredCustomers.map((c) => [
      `"${c.name.replaceAll('"', '""')}"`,
      `"${c.phone}"`,
      `"${c.email}"`,
      c.isRegistered ? "Registered" : "Guest",
      c.orderCount,
      c.totalSpent,
      c.lastOrderAt ? new Date(c.lastOrderAt).toISOString().slice(0, 10) : "",
      `"${c.location.replaceAll('"', '""')}"`,
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `karki-customers-${segment}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredCustomers.length} contacts to CSV.`);
  };

  // Exports a .vcf file so you can import all numbers into your phone in 1 tap for WhatsApp Broadcast Lists
  const handleExportVCard = () => {
    const phoneCustomers = filteredCustomers.filter((c) => Boolean(c.phone));
    if (phoneCustomers.length === 0) {
      showToast("No phone numbers in this filter.");
      return;
    }

    const vcards = phoneCustomers
      .map(
        (c) =>
          [
            "BEGIN:VCARD",
            "VERSION:3.0",
            `FN:KARKI - ${c.name}`,
            `TEL;TYPE=CELL:${c.phone}`,
            c.email ? `EMAIL:${c.email}` : "",
            "END:VCARD",
          ]
            .filter(Boolean)
            .join("\n")
      )
      .join("\n");

    const blob = new Blob([vcards], { type: "text/vcard;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `karki-whatsapp-broadcast-${phoneCustomers.length}.vcf`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(
      `Downloaded ${phoneCustomers.length} contacts (.vcf) for WhatsApp Broadcast!`
    );
  };

  const sentCount = Object.values(sentIds).filter(Boolean).length;

  return (
    <main className="min-h-screen bg-[#0B1519] text-[#F2F4F1]">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 lg:px-10">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-5 border-b border-white/[0.08] pb-7">
          <div className="flex items-center gap-4">
            <Link
              href="/admin"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-[#929E9B] transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={19} />
            </Link>

            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                KARKI<span className="text-[#C5E879]">.</span>
              </h1>
              <p className="mt-1 text-sm text-[#929E9B]">
                Customer CRM &amp; WhatsApp retention
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-[#C5E879]/20 bg-[#C5E879]/10 px-4 py-2 text-xs font-medium text-[#C5E879]">
            <Users size={15} />
            {customers.length} total contacts
          </div>
        </header>

        {/* Intro */}
        <section className="mt-10">
          <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-[#C5E879]">
            RETENTION &amp; BROADCASTS
          </p>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Customers
          </h2>
          <p className="mt-2 text-sm text-[#929E9B]">
            Every registered account and guest buyer synced from your store
            orders.
          </p>
        </section>

        {/* Stats */}
        <section className="mt-9 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5">
            <Users size={20} className="mb-4 text-[#C5E879]" />
            <p className="text-2xl font-semibold sm:text-3xl">{stats.total}</p>
            <p className="mt-2 text-xs text-[#929E9B]">All unique buyers</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5">
            <MessageCircle size={20} className="mb-4 text-[#C5E879]" />
            <p className="text-2xl font-semibold sm:text-3xl">
              {stats.withWhatsApp}
            </p>
            <p className="mt-2 text-xs text-[#929E9B]">Reachable on WhatsApp</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5">
            <Repeat size={20} className="mb-4 text-[#C5E879]" />
            <p className="text-2xl font-semibold sm:text-3xl">
              {stats.repeatBuyers}
            </p>
            <p className="mt-2 text-xs text-[#929E9B]">Repeat buyers (2+)</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] p-5">
            <Clock3 size={20} className="mb-4 text-[#C5E879]" />
            <p className="text-2xl font-semibold sm:text-3xl">
              {stats.inactiveBuyers}
            </p>
            <p className="mt-2 text-xs text-[#929E9B]">Due for follow-up (14d+)</p>
          </div>
        </section>

        {/* Campaign Composer */}
        <section className="mt-10 rounded-2xl border border-[#C5E879]/25 bg-[#121F23] p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#C5E879]">
                <Sparkles size={15} />
                <span>WhatsApp &amp; Email Campaign Composer</span>
              </div>
              <p className="mt-1 text-xs text-[#929E9B]">
                Use <code className="text-[#C5E879]">{"{first_name}"}</code> or{" "}
                <code className="text-[#C5E879]">{"{name}"}</code> to
                auto-personalize each message before tapping WhatsApp.
              </p>
            </div>

            {sentCount > 0 && (
              <div className="flex items-center gap-3 rounded-full border border-[#C5E879]/30 bg-[#C5E879]/10 px-3.5 py-1.5 text-xs text-[#C5E879]">
                <span>Sent in session: {sentCount}</span>
                <button
                  type="button"
                  onClick={() => setSentIds({})}
                  className="underline hover:text-white"
                >
                  Reset
                </button>
              </div>
            )}
          </div>

          {/* Preset Templates */}
          <div className="mt-4 flex flex-wrap gap-2">
            {CAMPAIGN_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setCampaignText(preset.text)}
                className="rounded-full border border-white/10 bg-[#0B1519] px-3.5 py-1.5 text-xs font-medium text-[#929E9B] transition hover:border-[#C5E879]/50 hover:text-[#C5E879]"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={campaignText}
            onChange={(e) => setCampaignText(e.target.value)}
            placeholder="Write your custom KARKI broadcast message..."
            className="mt-4 w-full rounded-xl border border-white/10 bg-[#0B1519] p-4 text-sm text-white outline-none transition placeholder:text-[#687572] focus:border-[#C5E879]/50"
          />

          {/* Bulk Export / Broadcast List Actions */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportVCard}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C5E879] px-4 py-2.5 text-xs font-bold text-[#142019] transition hover:bg-[#d5f293]"
            >
              <Contact size={15} />
              Save Contacts for WhatsApp Broadcast (.vcf)
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B1519] px-4 py-2.5 text-xs font-semibold text-white transition hover:border-[#C5E879]/50 hover:text-[#C5E879]"
            >
              <Download size={15} />
              Export CSV
            </button>

            <button
              type="button"
              onClick={() => void handleCopyEmails()}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B1519] px-4 py-2.5 text-xs font-semibold text-white transition hover:border-[#C5E879]/50 hover:text-[#C5E879]"
            >
              <Copy size={15} />
              Copy All Emails
            </button>

            {copiedNotice && (
              <span className="text-xs font-semibold text-[#C5E879]">
                {copiedNotice}
              </span>
            )}
          </div>
        </section>

        {/* Search & Audience Filters */}
        <section className="mt-10">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#929E9B]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, phone number, email, or city..."
                className="w-full rounded-xl border border-white/10 bg-[#121F23] py-3 pl-10 pr-4 text-sm outline-none transition placeholder:text-[#687572] focus:border-[#C5E879]/50"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { key: "all", label: `All (${stats.total})` },
                  { key: "whatsapp", label: `WhatsApp (${stats.withWhatsApp})` },
                  { key: "repeat", label: `Repeat (${stats.repeatBuyers})` },
                  { key: "inactive", label: `14d+ Inactive (${stats.inactiveBuyers})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSegment(tab.key)}
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                    segment === tab.key
                      ? "bg-[#C5E879] text-[#142019]"
                      : "border border-white/10 bg-[#121F23] text-[#929E9B] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Customer List */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredCustomers.map((customer) => {
              const isSent = Boolean(sentIds[customer.id]);
              const personalized = personalizeMessage(campaignText, customer);

              return (
                <article
                  key={customer.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#121F23] p-5 transition hover:border-[#C5E879]/35"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-semibold text-white">
                            {customer.name}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              customer.isRegistered
                                ? "bg-[#C5E879]/15 text-[#C5E879]"
                                : "bg-white/10 text-[#929E9B]"
                            }`}
                          >
                            {customer.isRegistered ? (
                              <>
                                <UserCheck size={11} />
                                Account
                              </>
                            ) : (
                              "Guest"
                            )}
                          </span>
                        </div>

                        {customer.location && (
                          <p className="mt-1 text-xs text-[#71817D]">
                            {customer.location}
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold text-[#C5E879]">
                          {naira.format(customer.totalSpent)}
                        </p>
                        <p className="text-[11px] text-[#929E9B]">
                          {customer.orderCount}{" "}
                          {customer.orderCount === 1 ? "order" : "orders"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-white/[0.06] pt-3.5 text-xs text-[#929E9B]">
                      <div className="flex items-center gap-2">
                        <Phone size={13} className="text-[#C5E879]" />
                        <span>{customer.phone || "No phone saved"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail size={13} className="text-[#C5E879]" />
                        <span className="truncate">
                          {customer.email || "No email saved"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Direct 1-Tap Outreach Buttons */}
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    {customer.phone ? (
                      <a
                        href={buildWhatsAppUrl(customer.phone, personalized)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          setSentIds((prev) => ({
                            ...prev,
                            [customer.id]: true,
                          }))
                        }
                        className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                          isSent
                            ? "border border-[#C5E879]/40 bg-[#C5E879]/15 text-[#C5E879]"
                            : "bg-[#C5E879] text-[#142019] hover:bg-[#d5f293]"
                        }`}
                      >
                        {isSent ? (
                          <>
                            <Check size={14} />
                            <span>Sent on WhatsApp</span>
                          </>
                        ) : (
                          <>
                            <MessageCircle size={14} />
                            <span>Send on WhatsApp</span>
                          </>
                        )}
                      </a>
                    ) : (
                      <span className="flex-1 rounded-xl border border-white/10 px-4 py-2.5 text-center text-xs text-[#687572]">
                        No WhatsApp number
                      </span>
                    )}

                    {customer.email && (
                      <a
                        href={`mailto:${customer.email}?subject=${encodeURIComponent(
                          "Update from KARKI Stores"
                        )}&body=${encodeURIComponent(personalized)}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B1519] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-[#C5E879]/40 hover:text-[#C5E879]"
                      >
                        <Mail size={14} />
                        <span>Email</span>
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {filteredCustomers.length === 0 && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#121F23] px-6 py-16 text-center">
              <Users size={34} className="mx-auto text-[#71817D]" />
              <h3 className="mt-4 text-lg font-semibold">
                No matching customers
              </h3>
              <p className="mt-2 text-sm text-[#929E9B]">
                Try clearing your search or switching audience segments.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}