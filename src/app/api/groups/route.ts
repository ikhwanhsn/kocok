import { z } from "zod";
import { requireUser, requireWalletUser } from "@/server/auth/require-user";
import {
  createGroup,
  listGroups,
  mapExplore,
  mapGroupToUi,
  getGroupById,
} from "@/server/groups/service";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

const createSchema = z.object({
  name: z.string().min(3),
  description: z.string().min(10),
  category: z.string().min(1),
  maxMembers: z.number().int().min(3).max(20),
  contributionAmountUsdc: z.string().min(1),
  frequency: z.enum(["mingguan", "dua-mingguan", "bulanan"]),
  totalPeriods: z.number().int().min(3).max(36),
  startDate: z.string().min(1),
  drawMethod: z.enum(["random", "fixed"]),
  eligibilityNotes: z.string().optional(),
  rules: z.array(z.string()).optional(),
  location: z.string().optional(),
});

const confirmSchema = z.object({
  groupId: z.string().min(1),
  signature: z.string().min(32),
  groupPda: z.string().min(32),
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const mine = searchParams.get("mine") === "1";
    const isPublic = searchParams.get("public") === "1";
    const groups = await listGroups({
      mine,
      isPublic,
      userId: user.id,
      search: searchParams.get("search") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      location: searchParams.get("location") ?? undefined,
    });

    if (isPublic && !mine) {
      return jsonOk(serializeBigInt(groups.map(mapExplore)));
    }

    const detailed = await Promise.all(
      groups.map(async (g) => mapGroupToUi(await getGroupById(g.id)))
    );
    return jsonOk(serializeBigInt(detailed));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireWalletUser();
    const raw = await request.json();

    if (
      raw &&
      typeof raw === "object" &&
      "signature" in raw &&
      "groupPda" in raw
    ) {
      const body = confirmSchema.parse(raw);
      const result = await createGroup(user, body);
      const detail = await getGroupById(result.group.id);
      const confirmed = result as {
        onChainGroupAddress?: string;
        onChainVaultAddress?: string;
        signature?: string;
      };
      return jsonOk(
        serializeBigInt({
          ...mapGroupToUi(detail),
          onChainGroupAddress: confirmed.onChainGroupAddress,
          onChainVaultAddress: confirmed.onChainVaultAddress,
          signature: confirmed.signature,
        })
      );
    }

    const body = createSchema.parse(raw);
    const result = await createGroup(user, body);
    const detail = await getGroupById(result.group.id);
    const prepared = result as {
      initializeTransaction?: string | null;
      groupSeed?: string | null;
      groupPda?: string | null;
      vaultPda?: string | null;
      instruction?: string;
      note?: string;
    };
    return jsonOk(
      serializeBigInt({
        ...mapGroupToUi(detail),
        initializeTransaction: prepared.initializeTransaction,
        groupSeed: prepared.groupSeed,
        groupPda: prepared.groupPda,
        vaultPda: prepared.vaultPda,
        instruction: prepared.instruction,
        note: prepared.note,
      }),
      undefined,
      { status: 201 }
    );
  } catch (error) {
    return jsonError(error);
  }
}
