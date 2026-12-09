import { ArrowLeft, Check, GraduationCap, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuthStore } from "@/store/auth.store";
import { usePublicPlans } from "../hooks/useSubscription";
import { ALL_SUBSCRIPTION_FEATURE_OPTIONS } from "../types/subscription.types";

function formatInr(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function PricingPage() {
  const user = useAuthStore((state) => state.user);
  const { data, isLoading, isError } = usePublicPlans();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-primary/5">
      <header className="border-b bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to={user ? "/" : "/auth/login"} className="flex items-center gap-3">
            <div className="brand-gradient flex h-10 w-10 items-center justify-center rounded-xl text-white">
              <GraduationCap size={20} />
            </div>
            <div>
              <p className="font-bold tracking-tight">NEXORA CRM</p>
              <p className="text-xs text-muted-foreground">
                Admissions SaaS Pricing
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link to="/">
                    <ArrowLeft size={15} className="mr-1.5" />
                    Dashboard
                  </Link>
                </Button>
                {user.role === "ADMIN" && (
                  <Button asChild size="sm">
                    <Link to="/billing">Manage Billing</Link>
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link to="/auth/login">Sign In</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/auth/register">Start Free</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="secondary" className="mb-3">
            Transparent SaaS Plans
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Plans designed for every admissions team
          </h1>
          <p className="mt-3 text-muted-foreground">
            Every self-registered organization begins on Free with instant CRM
            access. Upgrade anytime as your admissions volume and automation
            needs grow.
          </p>
        </div>

        {isLoading ? (
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <Card key={item} className="h-96 animate-pulse p-6" />
            ))}
          </div>
        ) : isError || !data ? (
          <Card className="mx-auto mt-10 max-w-lg p-6 text-center text-sm text-destructive">
            Unable to load subscription plan catalog. Please try again shortly.
          </Card>
        ) : (
          <>
            {(!data.billingConfigured || !data.commercialSelfServeAllowedInEnv) && (
              <div className="mx-auto mt-6 max-w-3xl rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-sm text-amber-800 dark:text-amber-200">
                <strong>Online subscription payments are currently unavailable.</strong>{" "}
                Self-registered workspaces start on the Free plan, and Super Admin can
                assign Pro, Enterprise, or complimentary plans manually.
              </div>
            )}

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {data.plans.map((plan) => {
                const isPopular = plan.plan === "PRO";
                return (
                  <Card
                    key={plan.plan}
                    className={
                      isPopular
                        ? "relative flex flex-col justify-between border-primary/50 p-6 shadow-xl"
                        : "flex flex-col justify-between p-6"
                    }
                  >
                    {isPopular && (
                      <Badge className="absolute -top-3 right-6">
                        Most Popular
                      </Badge>
                    )}

                    <div>
                      <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold">{plan.name}</h2>
                        <Badge variant="outline">{plan.plan}</Badge>
                      </div>

                      <p className="mt-2 text-sm text-muted-foreground">
                        {plan.tagline}
                      </p>

                      <div className="mt-6 flex items-baseline gap-1.5">
                        <span className="text-3xl font-bold sm:text-4xl">
                          {formatInr(plan.monthlyPriceInr)}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {plan.monthlyPriceInr > 0
                            ? "/ month"
                            : plan.billingPeriodLabel}
                        </span>
                      </div>

                      <div className="mt-4 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                        <p>
                          <strong className="text-foreground">Leads limit:</strong>{" "}
                          {plan.maxLeads === null
                            ? "Unlimited (fair-use & custom limits)"
                            : `${plan.maxLeads.toLocaleString("en-IN")} leads`}
                        </p>
                        <p className="mt-1">
                          <strong className="text-foreground">Team members:</strong>{" "}
                          {plan.maxActiveUsers === null
                            ? "Unlimited active members"
                            : `${plan.maxActiveUsers} active members`}
                        </p>
                      </div>

                      <ul className="mt-5 space-y-2.5 text-sm">
                        {plan.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <Check
                              size={16}
                              className="mt-0.5 shrink-0 text-primary"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-8">
                      {user?.role === "ADMIN" ? (
                        <Button
                          asChild
                          variant={isPopular ? "default" : "outline"}
                          className="w-full"
                        >
                          <Link to="/billing">
                            {plan.plan === "FREE"
                              ? "Manage in Billing"
                              : `Choose ${plan.name}`}
                          </Link>
                        </Button>
                      ) : user ? (
                        <Button asChild variant="outline" className="w-full">
                          <Link to="/">Back to Workspace</Link>
                        </Button>
                      ) : (
                        <Button
                          asChild
                          variant={isPopular ? "default" : "outline"}
                          className="w-full"
                        >
                          <Link to="/auth/register">Start Free Workspace</Link>
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>

            <Card className="mt-10 overflow-hidden p-6">
              <h3 className="text-lg font-semibold">Feature Comparison</h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="py-2.5 pr-4 font-medium">Module</th>
                      {data.plans.map((p) => (
                        <th key={p.plan} className="px-4 py-2.5 font-medium">
                          {p.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ALL_SUBSCRIPTION_FEATURE_OPTIONS.map((opt) => (
                      <tr key={opt.key} className="border-b last:border-b-0">
                        <td className="py-2.5 pr-4">{opt.label}</td>
                        {data.plans.map((p) => (
                          <td key={p.plan} className="px-4 py-2.5">
                            {p.features.includes(opt.key) ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                <Check size={15} /> Included
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border bg-card p-4 text-xs text-muted-foreground">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-primary" />
              <div className="space-y-1">
                <p>
                  External AI calling, telephony, and WhatsApp provider usage
                  charges are billed separately by their respective providers;
                  platform plan upgrades do not bypass third-party trial limits.
                </p>
                <p>{data.recurringLimitationNote}</p>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
