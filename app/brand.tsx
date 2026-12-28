"use client";
import { useSite } from "./site";
import Image from "next/image";

export default function Brand() {
  const { company } = useSite();
  return (
    <a className="brand" href="/" aria-label={company}>
      <Image src="/bhuiyanlab.png" width={42} height={42} alt="" unoptimized />
      {company === "BhuiyanLab" ? (
        <span>
          Bhuiyan<span style={{ color: "#285aff" }}>lab</span>
        </span>
      ) : (
        <span>{company}</span>
      )}
    </a>
  );
}
