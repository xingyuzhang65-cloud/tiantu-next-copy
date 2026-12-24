import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { mountJiaYouPrototype } from './jiayouPrototype';
import './JiaYouOrderDrawer.css';

export type JiaYouBill = {
  bill: string;
  container: string;
  boxes: number;
  actual: string;
  volume: string;
  containerType?: string;
  carrierCode?: string;
  destPort?: string;
};

export default function JiaYouOrderDrawer({ bill, onClose }: {
  bill: JiaYouBill;
  onClose: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const host = container.current;
    const app = document.getElementById('root');
    if (!host || !app) return;

    const previousInert = app.inert;
    app.inert = true;
    const dispose = mountJiaYouPrototype(host, bill, onClose);
    return () => {
      dispose();
      app.inert = previousInert;
    };
  }, [bill, onClose]);

  return createPortal(<div id="jy" ref={container} />, document.body);
}
