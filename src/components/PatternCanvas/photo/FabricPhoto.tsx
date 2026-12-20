import type { Field } from "@/stores/useHoopStore";
import { useEffect, useRef, useState } from "react";
import { Camera, FolderOpen, QrCode, X } from "lucide-react";
import qr from "qrcode-generator";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export type FabricOverlay = {
  field: Field;
  image: ImageBitmap;
  opacity: number;
  source: Blob;
  preview: Blob;
  warnings: string[];
};
type Props = {
  value: FabricOverlay | null;
  onChange: (value: FabricOverlay | null) => void;
};

function Preview({ blob }: { blob: Blob }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return (
    <img
      ref={ref}
      className="max-h-[45vh] w-full object-contain rounded-md"
      alt="Detected hoop with top edge in green"
    />
  );
}
function download(blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = blob instanceof File ? blob.name : "PP1-QR.jpg";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

function Capture({ value, onChange, close }: Props & { close: () => void }) {
  const api = window.electronAPI;
  const [ips, setIps] = useState<string[]>([]);
  const [ip, setIp] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState<Blob | null>(value?.source ?? null);
  const file = useRef<HTMLInputElement>(null);
  const job = useRef<Worker | null>(null);
  const generation = useRef(0);
  function stop() {
    generation.current++;
    job.current?.terminate();
    job.current = null;
    void api?.invoke("fabric:photo", "stop").catch(() => {});
    setCode("");
    setBusy(false);
  }
  useEffect(() => {
    const id = generation;
    const worker = job;
    let mounted = true;
    if (api)
      void api
        .invoke<string[]>("fabric:photo", "addresses")
        .then((list) => {
          if (mounted) {
            setIps(list);
            setIp(list[0] ?? "");
          }
        })
        .catch(() => {
          if (mounted) setError("Phone transfer unavailable.");
        });
    return () => {
      mounted = false;
      id.current++;
      worker.current?.terminate();
      void api?.invoke("fabric:photo", "stop").catch(() => {});
    };
  }, [api]);
  function processPhoto(blob: Blob) {
    stop();
    setSource(blob);
    setError("");
    setBusy(true);
    const current = generation.current;
    const failed = (message: string) => {
      if (current === generation.current) {
        stop();
        setError(message);
      }
    };
    try {
      const worker = new Worker(new URL("./photo.worker.ts", import.meta.url), {
        type: "module",
      });
      job.current = worker;
      worker.onerror = () =>
        failed("Photo processing failed. Try another image.");
      worker.onmessage = ({ data }) => {
        if (generation.current !== current) return;
        if (data.error) {
          failed(data.error);
          return;
        }
        stop();
        onChange({ ...data, source: blob, opacity: value?.opacity ?? 0.85 });
      };
      worker.postMessage(blob);
    } catch {
      failed("Unable to start photo processing.");
    }
  }
  async function pair() {
    if (!api || !ip) return;
    stop();
    setError("");
    setBusy(true);
    const current = generation.current;
    try {
      const url = await api.invoke<string>("fabric:photo", "start", ip);
      if (current !== generation.current) return;
      const q = qr(0, "M");
      q.addData(url);
      q.make();
      setCode(q.createDataURL(6, 4 * 6));
      while (current === generation.current) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        if (current !== generation.current) return;
        const bytes = await api.invoke<Uint8Array | null>(
          "fabric:photo",
          "take",
        );
        if (current !== generation.current) return;
        if (bytes) {
          processPhoto(
            new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
          );
          return;
        }
      }
    } catch {
      if (current === generation.current) {
        stop();
        setError("Connection failed or code expired. Try a new code.");
      }
    }
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>Fabric photo · PP1</DialogTitle>
        <DialogDescription>
          Use the 100 × 100 or 70 × 70 mm hoop. Include all four markers and
          keep the mounting side at the top. Take a straight overhead photo at
          1×.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-wrap gap-2 items-center">
        <input
          hidden
          ref={file}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) processPhoto(f);
          }}
        />
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => file.current?.click()}
        >
          <FolderOpen />
          Open photo
        </Button>
        {api && ips.length > 0 && (
          <>
            <select
              aria-label="Local network address"
              className="bg-background text-sm border rounded-md px-2 h-9"
              disabled={busy}
              value={ip}
              onChange={(e) => setIp(e.target.value)}
            >
              {ips.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
            <Button disabled={busy} onClick={pair}>
              <QrCode />
              Phone QR
            </Button>
          </>
        )}
        {busy && (
          <Button variant="outline" onClick={stop}>
            Cancel
          </Button>
        )}
      </div>
      {api && (
        <p className="text-xs text-muted-foreground">
          {ips.length
            ? "Phone QR uses unencrypted HTTP. Use trusted Wi-Fi only. One photo per code, valid for 3 minutes."
            : "No private IPv4 address available for phone transfer."}
        </p>
      )}
      {code ? (
        <div className="text-center text-sm">
          <img
            src={code}
            alt="Scan to send a photo"
            className="mx-auto w-64 rounded-lg mb-2"
          />
          Scan with your phone camera on the same Wi-Fi.
        </div>
      ) : busy ? (
        <p role="status">Processing…</p>
      ) : error ? (
        <p role="alert" className="text-sm text-destructive">
          {error} {value && "The previous photo is still active."}
        </p>
      ) : (
        value && (
          <>
            <strong>
              Detected {value.field} × {value.field} mm{" "}
              {value.field === 70 ? "(MFP70, experimental)" : ""}
            </strong>
            <Preview blob={value.preview} />
            <div className="text-sm space-y-1">
              <p>
                Check that the green edge faces the mount and the dashed outline
                follows the hoop opening.
              </p>
              {value.warnings.map((w) => (
                <p key={w} className="text-amber-700 dark:text-amber-300">
                  {w}
                </p>
              ))}
            </div>
          </>
        )
      )}
      <div className="flex gap-2 justify-end items-center">
        {source && (
          <Button variant="ghost" size="sm" onClick={() => download(source)}>
            Save source
          </Button>
        )}
        {value && (
          <Button
            variant="outline"
            onClick={() => {
              onChange(null);
              close();
            }}
          >
            Remove photo
          </Button>
        )}
        <Button onClick={close}>{value ? "Back to pattern" : "Close"}</Button>
      </div>
    </>
  );
}

export function FabricPhoto({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {value && (
        <>
          <input
            className="w-20"
            type="range"
            min="0"
            max="1"
            step=".05"
            aria-label="Photo opacity"
            title="Photo opacity"
            value={value.opacity}
            onChange={(e) =>
              onChange({ ...value, opacity: e.target.valueAsNumber })
            }
          />
          <Button
            size="icon-sm"
            variant="ghost"
            title="Remove photo"
            aria-label="Remove photo"
            onClick={() => onChange(null)}
          >
            <X />
          </Button>
        </>
      )}
      <Button
        size="sm"
        variant={value ? "secondary" : "outline"}
        onClick={() => setOpen(true)}
        className="mr-2"
      >
        <Camera />
        Fabric photo
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto">
          {open && (
            <Capture
              value={value}
              onChange={onChange}
              close={() => setOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
