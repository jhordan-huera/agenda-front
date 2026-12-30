import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { useCountUp } from "./analytics/use-count-up";
import { parseFigure, writeFigure, type Figure } from "./figure-text";

function Counting({ figure, text }: { figure: Figure; text: string }) {
  const shown = useCountUp(figure.value);
  return (
    <>
      <span aria-hidden>{shown === figure.value ? text : writeFigure(figure, shown)}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}

const counted = (node: ReactNode): ReactNode => {
  if (typeof node !== "number" && typeof node !== "string") return node;
  const figure = parseFigure(String(node));
  return figure ? <Counting figure={figure} text={String(node)} /> : node;
};

/**
 * Una cifra que cuenta hasta su valor al abrir la página, como las de la analítica (spec 082): «42», «74 %», «$1.250». Si trae algo más al lado
 * («4 de 6»), cuenta sólo la primera. Lo que no es una cifra («mié 2», «—») queda igual, y el lector de pantalla oye siempre la de verdad.
 */
export function CountUp({ children }: { children: ReactNode }) {
  if (!isValidElement<{ children?: ReactNode }>(children) || children.type !== Fragment) return counted(children);
  const [first, ...rest] = Children.toArray(children.props.children);
  return (
    <>
      {counted(first)}
      {rest}
    </>
  );
}
