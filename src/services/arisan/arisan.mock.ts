import { arisanGroups, exploreArisan } from "@/lib/mock-data/arisan";
import { currentUser } from "@/lib/mock-data/users";
import { parseUsdc } from "@/lib/formatters/usdc";
import type { ArisanGroup, ExploreArisan } from "@/types/arisan";
import type { ArisanService, CreateArisanInput } from "./arisan.interface";

const CREATED_KEY = "kocok_created_arisan";

function delay(ms = 400) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCreated(): ArisanGroup[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CREATED_KEY);
    return raw ? (JSON.parse(raw) as ArisanGroup[]) : [];
  } catch {
    return [];
  }
}

function saveCreated(items: ArisanGroup[]) {
  if (typeof window !== "undefined") {
    localStorage.setItem(CREATED_KEY, JSON.stringify(items));
  }
}

export const arisanMockService: ArisanService = {
  async listMyArisan(): Promise<ArisanGroup[]> {
    await delay();
    return [...getCreated(), ...arisanGroups];
  },

  async getById(id: string): Promise<ArisanGroup | null> {
    await delay(200);
    const created = getCreated().find((g) => g.id === id);
    if (created) return created;
    return arisanGroups.find((g) => g.id === id) ?? null;
  },

  async explore(filters): Promise<ExploreArisan[]> {
    await delay();
    let items = [...exploreArisan];
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      items = items.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.location.toLowerCase().includes(q)
      );
    }
    if (filters?.category && filters.category !== "Semua") {
      items = items.filter((i) => i.category === filters.category);
    }
    if (filters?.location && filters.location !== "Semua") {
      items = items.filter((i) =>
        i.location.toLowerCase().includes(filters.location!.toLowerCase())
      );
    }
    return items;
  },

  async create(input: CreateArisanInput) {
    await delay(800);
    const id = `arisan-created-${Date.now()}`;
    const group: ArisanGroup = {
      id,
      name: input.name,
      description: input.description,
      category: input.category,
      location: currentUser.location,
      avatar: input.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 3)
        .toUpperCase(),
      status: "pending",
      organizerId: currentUser.id,
      organizerName: currentUser.name,
      organizerVerified: true,
      memberCount: 1,
      maxMembers: input.maxMembers,
      contributionAmount: parseUsdc(input.contributionAmountUsdc).toString(),
      frequency: input.frequency as ArisanGroup["frequency"],
      totalPeriods: input.totalPeriods,
      currentPeriod: 0,
      startDate: input.startDate,
      nextDrawDate: input.startDate,
      totalCollected: 0,
      paidMembersThisPeriod: 0,
      drawMethod: input.drawMethod as ArisanGroup["drawMethod"],
      isPublic: true,
      rules: input.rules ?? [
        "Iuran dibayar sebelum jatuh tempo.",
        "Pengundian dilakukan secara transparan.",
      ],
      members: [
        {
          id: `m-${id}`,
          userId: currentUser.id,
          name: currentUser.name,
          avatar: currentUser.avatar,
          role: "organizer",
          paymentStatus: "pending",
          contributionsPaid: 0,
          totalDue: 0,
          eligible: true,
          joinedAt: new Date().toISOString().slice(0, 10),
          hasWon: false,
        },
      ],
      contributions: [],
      drawHistory: [],
      activities: [
        {
          id: `act-${id}`,
          arisanId: id,
          type: "update",
          title: "Grup dibuat",
          description: `${currentUser.name} membuat arisan baru.`,
          date: new Date().toISOString(),
          actorName: currentUser.name,
        },
      ],
    };
    const created = getCreated();
    created.unshift(group);
    saveCreated(created);
    return {
      ...group,
      signature: "demo-init",
      explorerUrl: "#",
    };
  },

  async requestJoin(id: string) {
    await delay(600);
    return {
      success: true,
      message: `Permintaan bergabung ke grup telah dikirim. (Demo — ID: ${id})`,
      signature: "demo-join",
      explorerUrl: "#",
    };
  },

  async startGroup(id: string) {
    await delay(600);
    return {
      signature: `demo-start-${id}`,
      explorerUrl: "#",
    };
  },

  async closeRound(id: string) {
    await delay(600);
    return {
      signature: `demo-close-${id}`,
      explorerUrl: "#",
      completed: false,
    };
  },

  async fetchOnChainState() {
    await delay(100);
    return null;
  },
};
