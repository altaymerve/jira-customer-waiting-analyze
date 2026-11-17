import { AssignForm } from "@/components/AssignForm";
import { Accent, PageHead } from "@/components/ui";
import { currentLoads, dataset, history } from "@/lib/data";

export const metadata = { title: "Atama Önerisi · Talep Akış Analizi" };

export default function AssignPage() {
  return (
    <>
      <PageHead
        eyebrow="Atama Önerisi"
        title={<>Bu İş Kime <Accent>Atanmalı?</Accent></>}
        lede={`Yeni bir talebi, daha önce tamamlanan ${history.length} işle karşılaştırır: modül, teknik ayrıntı, metin, efor ve müşteri benzerliğine bakar; kişinin şu anki yükünü de hesaba katar.`}
      />
      <AssignForm history={history} people={dataset.people} loads={currentLoads()} />
    </>
  );
}
