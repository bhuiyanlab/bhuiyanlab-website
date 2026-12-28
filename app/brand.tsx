import Image from "next/image";

export default function Brand() {
  return (
    <a className="brand" href="/" aria-label="BhuiyanLab">
      <Image src="/bhuiyanlab.png" width={42} height={42} alt="" unoptimized />
      <span>Bhuiyan<span style={{ color: "#285aff" }}>lab</span></span>
    </a>
  );
}
