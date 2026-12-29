import Link from "next/link";
import type { AnchorHTMLAttributes, Ref } from "react";

/** O elemento dos botões em forma de link: rotas do app navegam com next/link; download, /api, âncoras e endereços externos ficam em <a>. */
export function Ancora({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { ref?: Ref<HTMLAnchorElement> }) {
  const rotaInterna = href !== undefined && /^\/(?!\/|api\/)/.test(href) && props.download === undefined && props.target === undefined;
  return rotaInterna ? <Link href={href} {...props} /> : <a href={href} {...props} />;
}
