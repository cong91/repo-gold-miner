"use client";

import { useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function FactorBreakdownChart({ factorScores }: { factorScores: Record<string, number> }) {
  const t = useTranslations("validator");
  const data = Object.entries(factorScores).map(([name, value]) => ({
    name,
    value: Number(value.toFixed(2)),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("factorBreakdown")}</CardTitle>
        <CardDescription>{t("factorBreakdownDesc")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
              <XAxis dataKey="name" stroke="#a1a1aa" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} stroke="#a1a1aa" />
              <Tooltip contentStyle={{ background: "#09090b", border: "1px solid #27272a" }} />
              <Bar dataKey="value" fill="#22d3ee" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
