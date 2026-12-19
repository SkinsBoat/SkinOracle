import { Clock, Eye, ShieldAlert, Target } from "lucide-react";
import React from "react";
import {
  KnowledgeBullets,
  KnowledgeCallout,
  KnowledgeCode,
  KnowledgeHeading,
  KnowledgeParagraph,
  KnowledgeStepList,
} from "./components/KnowledgeBlocks";

export type KnowledgeCategory =
  "Snipe Flow" | "Valuation" | "Execution" | "Risk & Safety";

export interface KnowledgeArticle {
  id: string;
  category: KnowledgeCategory;
  title: string;
  summary: string;
  readTime: string;
  badgeColor: string;
  icon: React.ReactNode;
  content: React.ReactNode;
}

export const KNOWLEDGE_CATEGORIES: KnowledgeCategory[] = [
  "Snipe Flow",
  "Valuation",
  "Execution",
  "Risk & Safety",
];

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: "soclose-flow",
    category: "Snipe Flow",
    title: "Managing the SoClose Flow — Widen to Calculate, Narrow to Snipe",
    summary:
      "Build your accepted prices on a wide, stable market baseline (8–15 markets), then stream live only your main execution venues. You never need to keep refreshing markets you do not snipe on.",
    readTime: "4 min read",
    badgeColor: "#38bdf8",
    icon: <Target size={18} style={{ color: "#38bdf8" }} />,
    content: (
      <>
        <KnowledgeParagraph>
          SoClose is a sniping terminal — it only compares live listings against
          the <strong>accepted prices (buy ceilings)</strong> you already
          calculated. The quality of your deals is decided long before you press{" "}
          <KnowledgeCode>Scan</KnowledgeCode>. Treat the two stages as separate
          jobs: a <strong>wide baseline</strong> to decide the price, and a{" "}
          <strong>narrow stream</strong> to hunt the deal.
        </KnowledgeParagraph>

        <KnowledgeCallout tone="tip" title="Golden Rule">
          Widen to calculate. Narrow to snipe. Use many stable markets to build
          the buy ceiling, but refresh only the marketplaces you can actually
          execute on.
        </KnowledgeCallout>

        <KnowledgeHeading>
          Step 1 — Anchor Buy Ceilings on 8–15 Stable Markets
        </KnowledgeHeading>
        <KnowledgeParagraph>
          Accepted prices are a consensus. The more independent, stable cash
          markets feed the calculation, the harder it is for one spoofed ask or
          a thin order book to drag your ceiling in the wrong direction. Aim for
          roughly <strong>8–15 stable markets</strong> before you calculate.
        </KnowledgeParagraph>
        <KnowledgeBullets
          items={[
            <>
              <strong>Stable</strong> means real cash listings on liquid,
              high-volume marketplaces such as CSFloat, BUFF163, Skinport,
              DMarket, Market.CSGO, and LIS-SKINS.
            </>,
            <>
              Use the <strong>Hide Trade</strong> toggle in{" "}
              <strong>Pricing Central &gt; Step 1</strong> to strip
              virtual-credit and trade-bot venues — Steam, CS.MONEY (Trade),
              Tradeit.gg (Trade), Swap.gg, SkinsMonkey, and LOOT.Farm — because
              their inflated balances distort cash averaging.
            </>,
            <>
              Add markets for breadth, but keep every one of them a genuine cash
              market. Ten solid sources beat twenty shaky ones.
            </>,
          ]}
        />

        <KnowledgeCallout tone="warning" title="Never anchor on trade credit">
          Steam wallet funds and swap-site credit carry a hidden markup. Mixing
          them into your consensus makes a buy ceiling look safe while your real
          cash exit sits far lower.
        </KnowledgeCallout>

        <KnowledgeHeading>
          Step 2 — Calculate Accepted Prices (Buy Ceilings)
        </KnowledgeHeading>
        <KnowledgeParagraph>
          In Pricing Central, load your price cache and calculate accepted
          prices. They persist locally and are reused by every workstation —
          CSFloat, DMarket, and SoClose. Think of them as a running estimate you
          keep current with normal use, not a fixed reference.
        </KnowledgeParagraph>

        <KnowledgeHeading>
          Step 3 — In SoClose, Select Only Your Execution Venues
        </KnowledgeHeading>
        <KnowledgeParagraph>
          Open SoClose and set <strong>Scanner Parameters</strong> to the
          marketplaces you can actually buy on and want to snipe from. The
          scanner evaluates cached prices only for the markets selected here —
          so this is your execution scope, not your valuation scope.
        </KnowledgeParagraph>

        <KnowledgeHeading>
          Step 4 — Refresh Only the Markets You Snipe On
        </KnowledgeHeading>
        <KnowledgeParagraph>
          This is the core trick. You do not need to keep refreshing markets you
          will never buy from. Once the baseline is set and accepted prices are
          stored, keep your live refresh and scan loop on your{" "}
          <strong>main marketplaces only</strong>. Everything else was a
          one-time input to the ceiling, not a live hunting ground.
        </KnowledgeParagraph>
        <KnowledgeBullets
          items={[
            <>
              Fewer refreshed markets means more headroom in provider rate
              limits and a faster, tighter scan.
            </>,
            <>
              The deals that matter are the ones you can execute. Dead-market
              listings only add noise.
            </>,
            <>
              A full multi-market pull belongs with your accepted-price work,
              not with live deal sniping.
            </>,
          ]}
        />

        <KnowledgeHeading>Step 5 — Keep Your Ceilings Current</KnowledgeHeading>
        <KnowledgeParagraph>
          Accepted prices reflect the market only at the moment you calculated
          them. Prices move constantly, so treat your buy ceilings as something
          you keep current in normal use — not something you set once and lean
          on for a long time.
        </KnowledgeParagraph>

        <KnowledgeCallout tone="info" title="Your Edge, Your Call">
          You know the markets you trade. Stay aware of how old your accepted
          prices are and keep them current as part of how you work.
        </KnowledgeCallout>

        <KnowledgeStepList
          steps={[
            {
              title: "Wide baseline",
              body: "Scan 8–15 stable cash markets and calculate accepted prices (buy ceilings).",
            },
            {
              title: "Narrow execution",
              body: "In SoClose, select your main marketplaces and keep the live refresh loop on those only.",
            },
            {
              title: "Stay current",
              body: "Keep your accepted prices current in normal use rather than relying on a single older snapshot.",
            },
          ]}
        />
      </>
    ),
  },
  {
    id: "third-party-execution-safety",
    category: "Risk & Safety",
    title: "Third-Party Marketplace Execution — Verify Before You Rely On It",
    summary:
      "Marketplace APIs, endpoints, and execution logic can change without notice. Update, re-check, and validate every action with dust items before trusting it with real inventory.",
    readTime: "2 min read",
    badgeColor: "#f59e0b",
    icon: <ShieldAlert size={18} style={{ color: "#f59e0b" }} />,
    content: (
      <>
        <KnowledgeCallout
          tone="warning"
          title="Execution Can Break Without Warning"
        >
          Marketplace APIs, endpoints, and execution logic can change without
          notice, and third-party integrations may return unexpected or
          incorrect results. A flow that worked yesterday is not guaranteed to
          work today.
        </KnowledgeCallout>

        <KnowledgeHeading>Stay Current</KnowledgeHeading>
        <KnowledgeParagraph>
          Run the latest Skin Oracle release and re-check every execution path
          after an update. When a marketplace changes its API or rules, old
          assumptions can silently fail — sometimes placing an order you did not
          intend.
        </KnowledgeParagraph>

        <KnowledgeHeading>Test With Dust Items First</KnowledgeHeading>
        <KnowledgeParagraph>
          Before trusting any feature with real inventory, test it end-to-end
          with <strong>dust items</strong> (cheap skins). Validate that every
          action behaves safely for your operations:
        </KnowledgeParagraph>
        <KnowledgeBullets
          items={[
            <>
              Placing buy orders and DMarket targets at your intended prices.
            </>,
            <>
              Creating listings and targets — and confirming the price, fee, and
              quantity are correct.
            </>,
            <>Editing and cancelling orders without leaving open exposure.</>,
            <>
              Sniping a SoClose deal end-to-end and confirming the resulting
              position matches what you expected.
            </>,
          ]}
        />

        <KnowledgeCallout tone="tip" title="Rule of thumb">
          If you have not personally executed the exact flow on a dust item
          after the last app or marketplace update, treat it as untested.
        </KnowledgeCallout>
      </>
    ),
  },
  {
    id: "verify-item-before-buy",
    category: "Risk & Safety",
    title: "Verify the Exact Item Before You Buy — Vanilla vs. Finish Variants",
    summary:
      "Near-identical listings sit side by side in search results. One mis-click can buy ★ StatTrak™ Ursus Knife | Boreal Forest (Field-Tested) when you wanted the vanilla ★ StatTrak™ Ursus Knife. Confirm the full item name, finish, wear, and StatTrak™ status before every purchase.",
    readTime: "3 min read",
    badgeColor: "#f472b6",
    icon: <Eye size={18} style={{ color: "#f472b6" }} />,
    content: (
      <>
        <KnowledgeCallout tone="warning" title="The One-Click Trap">
          A real support case: a trader intended to buy the{" "}
          <strong>vanilla ★ StatTrak™ Ursus Knife</strong> but purchased{" "}
          <strong>
            ★ StatTrak™ Ursus Knife | Boreal Forest (Field-Tested)
          </strong>{" "}
          because it appeared alongside it in the search results. Both names
          begin identically — only the finish and wear differ — so a single
          mismatched click bought the wrong item. Refunds are not automatic and
          depend entirely on the marketplace.
        </KnowledgeCallout>

        <KnowledgeParagraph>
          Skins are not uniquely named for convenience — every part of the title
          is a distinct attribute. Before you click buy, read the{" "}
          <strong>full</strong> item name from left to right, not just the first
          few words that match what you searched for.
        </KnowledgeParagraph>

        <KnowledgeHeading>Read the Item Name in Four Parts</KnowledgeHeading>
        <KnowledgeStepList
          steps={[
            {
              title: "Base weapon",
              body: (
                <>
                  <KnowledgeCode>★ StatTrak™ Ursus Knife</KnowledgeCode> — the
                  weapon, its special attribute (★ for knives/gloves), and the
                  StatTrak™ kill counter. This alone is <strong>not</strong> the
                  full item.
                </>
              ),
            },
            {
              title: "Finish after the pipe",
              body: (
                <>
                  Everything after <KnowledgeCode>|</KnowledgeCode> is the paint
                  or finish, e.g. <KnowledgeCode>| Boreal Forest</KnowledgeCode>
                  . A <strong>vanilla</strong> item has <strong>no</strong> pipe
                  and no finish.
                </>
              ),
            },
            {
              title: "Wear in parentheses",
              body: (
                <>
                  <KnowledgeCode>(Factory New)</KnowledgeCode> through{" "}
                  <KnowledgeCode>(Battle-Scarred)</KnowledgeCode> describe a
                  skin&apos;s condition.{" "}
                  <strong>Vanilla items carry no wear tag.</strong>
                </>
              ),
            },
            {
              title: "Prefix modifiers",
              body: (
                <>
                  <KnowledgeCode>★</KnowledgeCode> and{" "}
                  <KnowledgeCode>StatTrak™</KnowledgeCode> change both the item
                  and its value. Confirm they appear exactly where you intended.
                </>
              ),
            },
          ]}
        />

        <KnowledgeCallout tone="info" title="Vanilla Means No Finish, No Wear">
          If you want a vanilla knife, the title must read exactly{" "}
          <KnowledgeCode>★ StatTrak™ Ursus Knife</KnowledgeCode> — with{" "}
          <strong>no</strong> <KnowledgeCode>| Boreal Forest</KnowledgeCode> and{" "}
          <strong>no</strong> <KnowledgeCode>(Field-Tested)</KnowledgeCode>. If
          either appears, it is a different item.
        </KnowledgeCallout>

        <KnowledgeHeading>Pre-Purchase Checklist</KnowledgeHeading>
        <KnowledgeBullets
          items={[
            <>
              Match the <strong>entire</strong> title string, not the first
              words that happen to match your query.
            </>,
            <>
              Confirm the finish: buying vanilla? The name must have{" "}
              <strong>no</strong> <KnowledgeCode>|</KnowledgeCode> segment.
            </>,
            <>Confirm the wear: vanilla has none; every skin always has one.</>,
            <>
              Re-check <KnowledgeCode>★</KnowledgeCode> and{" "}
              <KnowledgeCode>StatTrak™</KnowledgeCode> — they are easy to
              overlook in a dense results grid.
            </>,
            <>
              Sanity-check the price: a finish variant and its vanilla
              counterpart rarely share the same buy ceiling. A listing far from
              your accepted price is a warning sign, not a deal.
            </>,
          ]}
        />

        <KnowledgeCallout
          tone="warning"
          title="If You Already Bought the Wrong Item"
        >
          Do not withdraw, accept, or trade the item. Contact the marketplace
          support where the order was placed with your{" "}
          <strong>Order or Trade ID</strong>, the exact item name, and the
          timestamp. Many venues can reverse an untouched purchase. Skin Oracle
          cannot cancel or refund third-party marketplace orders on your behalf.
        </KnowledgeCallout>
      </>
    ),
  },
  {
    id: "stale-listing-freshness",
    category: "Valuation",
    title: "Outdated Provider Data Makes Your Buy Ceilings Wrong",
    summary:
      "Accepted prices (buy ceilings) are calculated from the listings data your price providers supply across every market. If that data is expired — sold or unavailable items still showing as live — your ceilings drift away from the real market and can lead you into bad buys. Learn to spot stale data and know when not to trust your numbers.",
    readTime: "3 min read",
    badgeColor: "#22d3ee",
    icon: <Clock size={18} style={{ color: "#22d3ee" }} />,
    content: (
      <>
        <KnowledgeCallout
          tone="warning"
          title="Stale Data Quietly Poisons Your Ceilings"
        >
          Your accepted prices are only as good as the listings they were
          calculated from. When a price provider&apos;s data is out of date —
          for example sold or unavailable items still sitting in the feed
          because updates were paused — your buy ceilings get built on supply
          that no longer exists. Nothing looks broken: the numbers render
          normally, but they describe a market that has already moved on.
        </KnowledgeCallout>

        <KnowledgeParagraph>
          The chain is simple:{" "}
          <strong>
            listings data → accepted-price consensus → buy ceilings → your
            decisions
          </strong>
          . If the input is stale, every step after it is wrong. A ceiling that
          is too high makes you overpay; one that is skewed by phantom listings
          makes you chase deals that cannot be filled or miss the ones that can.
          Stale data does not just hide opportunity — it quietly pushes you
          toward <strong>bad decisions that look justified</strong>.
        </KnowledgeParagraph>

        <KnowledgeHeading>Where Outdated Data Comes From</KnowledgeHeading>
        <KnowledgeBullets
          items={[
            <>
              A price provider pauses or delays its updates — for example during
              maintenance — and keeps returning old listings that look current.
            </>,
            <>
              Items that were sold or delisted linger in a provider&apos;s data
              long after they are gone, so they still count as available supply.
            </>,
            <>
              One source stops refreshing while the rest keep moving, so the
              blended market you calculate no longer matches reality.
            </>,
          ]}
        />

        <KnowledgeHeading>How It Shows Up in Your Terminal</KnowledgeHeading>
        <KnowledgeBullets
          items={[
            <>
              Listings that appear available but cannot be bought when you try
              to execute.
            </>,
            <>
              Prices that stay frozen — identical for a suspiciously long time —
              while other markets move.
            </>,
            <>
              Buy ceilings that look attractive but drift far from what you see
              when you check a live source.
            </>,
          ]}
        />

        <KnowledgeCallout tone="info" title="Why Freshness Is the Whole Game">
          We calculate on the expectation that listings data reflects the market{" "}
          <strong>right now</strong> — not hours or days ago. When providers
          fall behind, the safest move is to treat that data as untrustworthy
          rather than calculate on it. Fresh, incomplete data beats complete but
          expired data every time.
        </KnowledgeCallout>

        <KnowledgeHeading>What to Do</KnowledgeHeading>
        <KnowledgeStepList
          steps={[
            {
              title: "Watch your data's age",
              body: "Check when your listings and accepted prices were last updated. If you cannot confirm they are recent, assume they are not.",
            },
            {
              title: "Distrust frozen data",
              body: "If prices have not moved across a whole market while others are moving, or a provider has been paused, treat its listings as expired until you confirm they are live again.",
            },
            {
              title: "Recalculate after freshness returns",
              body: "Once updates resume, recalculate accepted prices so your buy ceilings reflect the current market — not the frozen snapshot you were staring at.",
            },
            {
              title: "Sanity-check before you act",
              body: "Before committing to a deal, verify the item against a live source. A listing that does not exist on the actual market is not a ceiling worth trusting.",
            },
          ]}
        />

        <KnowledgeCallout tone="tip" title="Rule of thumb">
          If you cannot verify the data is current, assume it is stale. Do not
          calculate, size, or buy on expired data — it will lead you to wrong
          decisions that look right.
        </KnowledgeCallout>
      </>
    ),
  },
];
