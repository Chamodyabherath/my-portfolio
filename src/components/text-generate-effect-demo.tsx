"use client";
import { TextGenerateEffect } from "@/components/ui/text-generate-effect";

const lede =
  "Building reliable systems, scalable applications, and thoughtful digital experiences.";
const description =
  "I work across enterprise software, backend architecture, and modern frontend development using Laravel, Next.js, and React.";

export default function TextGenerateEffectDemo() {
  return (
    <>
      <TextGenerateEffect
        words={lede}
        className="[&_p]:max-w-[29ch] [&_p]:[font-size:clamp(1.14rem,1.8vw,1.55rem)]"
      />
      <TextGenerateEffect
        words={description}
        className="[&_p]:max-w-[44ch] [&_p]:[font-size:1rem] [@media(max-width:680px)]:[&_p]:[font-size:0.94rem]"
      />
    </>
  );
}
