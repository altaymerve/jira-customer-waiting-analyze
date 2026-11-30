import { AssignForm } from "@/components/AssignForm";
import { Accent, PageHead } from "@/components/ui";
import { ANALYST_DEFAULT_CAPACITY, analystHistory, analystLoads, analysts, dataset, durations, little } from "@/lib/data";

export const metadata = { title: "Atama Önerisi · Talep Akış Analizi" };

export default function AssignPage() {
  return (
    <>
      <PageHead
        eyebrow="Atama Önerisi"
        title={<>Bu İş Kime <Accent>Atanmalı?</Accent></>}
        lede={`Yeni bir talebi yalnızca ${analysts.length} analistten birine önerir. Daha önce tamamlanan ${analystHistory.length} işle karşılaştırır: modül, teknik ayrıntı, metin, efor ve müşteri benzerliğine bakar; analistin üzerindeki açık işleri (müşteri yanıtı bekleyenler dâhil) de hesaba katar.`}
      />
      <AssignForm
        history={analystHistory}
        people={analysts}
        loads={analystLoads()}
        defaultCapacity={ANALYST_DEFAULT_CAPACITY}
        lambdaPerDay={little.lambdaPerAnalyst}
        medianDays={little.medianDays}
        nowMs={dataset.nowMs}
        durations={durations}
      />
    </>
  );
}
