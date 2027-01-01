import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { FrontBar } from "@/components/home/front/FrontBar";
import {
  listPublishedPackages,
  openPackageCheckoutData,
  type PackageWithCourses,
} from "@/lib/packages.functions";
import { GroupMemberPicker, type GroupMember } from "@/components/packages/GroupMemberPicker";
import { PackDialog } from "@/components/packages/PackDialog";
import { PackagesView } from "@/components/packages/PackagesView";
import { GROUP, PACKAGES as c, money } from "@/components/packages/copy";
import { StudentChoicePickerModal } from "@/components/packages/StudentChoicePickerModal";
import { initializePaddle, getPaddlePriceId } from "@/lib/paddle";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/packages/")({
  head: () => ({
    meta: [
      { title: "Packages — AquaQBank" },
      {
        name: "description",
        content:
          "Packages open several question banks and recorded lectures with one payment, for one student or for a group.",
      },
    ],
  }),
  component: PackagesPage,
});

function PackagesPage() {
  const navigate = useNavigate();
  const { user, profile, loading } = useAuth();
  const load = useServerFn(listPublishedPackages);
  const validate = useServerFn(openPackageCheckoutData);

  const [packages, setPackages] = useState<PackageWithCourses[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [groupPick, setGroupPick] = useState<{
    pkg: PackageWithCourses;
    members: GroupMember[];
  } | null>(null);
  const [choicePickPkg, setChoicePickPkg] = useState<PackageWithCourses | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await load();
        setPackages(data);
      } catch (e: any) {
        setError(e?.message ?? c.failed);
      }
    })();
  }, [load]);

  async function startCheckout(
    pkg: PackageWithCourses,
    memberIds: string[],
    selectedCourseIds: string[] = [],
  ) {
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    setOpening(pkg.id);
    setError(null);
    try {
      const { paddlePriceId, customData } = await validate({
        data: {
          packageId: pkg.id,
          memberIds,
          selectedCourseIds: selectedCourseIds.length > 0 ? selectedCourseIds : undefined,
        },
      });
      await initializePaddle();
      const resolvedPriceId = await getPaddlePriceId(paddlePriceId);
      window.Paddle.Checkout.open({
        items: [{ priceId: resolvedPriceId, quantity: 1 }],
        customer: {
          email: user.email ?? undefined,
          name:
            profile?.full_name ||
            (user.user_metadata?.full_name as string) ||
            (user.user_metadata?.name as string) ||
            undefined,
          ...((user.user_metadata as any)?.paddle_customer_id
            ? { id: (user.user_metadata as any).paddle_customer_id }
            : {}),
        },
        customData: { userId: user.id, ...customData },
        settings: {
          displayMode: "overlay",
          theme: "light",
          successUrl: `${window.location.origin}/checkout/success?packageId=${pkg.id}`,
          allowLogout: false,
          variant: "express",
          showAddDiscounts: false,
        },
      });
    } catch (e: any) {
      setError(e?.message ?? c.checkoutFailed);
    } finally {
      setOpening(null);
      setGroupPick(null);
      setChoicePickPkg(null);
    }
  }

  function onSubscribe(pkg: PackageWithCourses) {
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    if (pkg.package_type === "group") {
      setGroupPick({ pkg, members: [] });
    } else if (pkg.selection_mode === "student_choice") {
      setChoicePickPkg(pkg);
    } else {
      startCheckout(pkg, [], []);
    }
  }

  const seats = groupPick ? groupPick.pkg.group_size - 1 : 0;

  return (
    <div className="fp pk min-h-screen">
      {user ? <SiteHeader /> : loading ? <div className="fp-bar-in" /> : <FrontBar />}
      <PackagesView packages={packages} error={error} opening={opening} onSubscribe={onSubscribe} />

      {choicePickPkg && (
        <StudentChoicePickerModal
          pkg={choicePickPkg}
          loading={opening === choicePickPkg.id}
          onClose={() => setChoicePickPkg(null)}
          onConfirm={(selectedCourseIds) => {
            startCheckout(choicePickPkg, [], selectedCourseIds);
          }}
        />
      )}

      {groupPick && (
        <PackDialog
          title={groupPick.pkg.name}
          text={GROUP.text(Math.max(1, seats))}
          onClose={() => setGroupPick(null)}
          foot={
            <>
              <p role="status">
                {groupPick.members.length + 1} of {groupPick.pkg.group_size}
              </p>
              <button
                type="button"
                className="fp-btn"
                onClick={() =>
                  startCheckout(
                    groupPick.pkg,
                    groupPick.members.map((m) => m.id),
                    [],
                  )
                }
                disabled={opening === groupPick.pkg.id || groupPick.members.length !== seats}
              >
                {opening === groupPick.pkg.id
                  ? c.opening
                  : GROUP.pay(money(groupPick.pkg.price, groupPick.pkg.currency))}
                {opening !== groupPick.pkg.id && (
                  <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
                )}
              </button>
            </>
          }
        >
          <GroupMemberPicker
            totalSeats={groupPick.pkg.group_size}
            needed={Math.max(1, seats)}
            value={groupPick.members}
            onChange={(members) => setGroupPick({ ...groupPick, members })}
          />
        </PackDialog>
      )}
    </div>
  );
}
