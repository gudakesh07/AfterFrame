import { notFound } from "next/navigation";
import { MascotFace, moods } from "../../components/mascot";

export default function MascotLab() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <main style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", maxWidth: 480, margin: "60px auto", gap: 40 }}>
      {moods.map(mood => <div key={mood} style={{ textAlign: "center" }}><MascotFace mood={mood}/>{mood}</div>)}
    </main>
  );
}
