import { CircleCheck, CircleQuestionMark, Contact, Download, FolderOpen, Link, Mail, MessageCircle, RotateCcw, StickyNote, Wifi } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import type { QuickSaver } from "./useQuickProject";

import { Panel } from "@/components/qr-produccion/layout/Panel";
import { svgDataUrl } from "@/components/qr-produccion/preview/useTile";
import { ColorField } from "@/components/qr-produccion/qr-style/ColorField";
import { LogoControls } from "@/components/qr-produccion/qr-style/LogoControls";
import { ShapePicker, type ShapeOption } from "@/components/qr-produccion/qr-style/ShapePicker";
import { EyeBallSwatch, EyeFrameSwatch, ModuleSwatch, OutlineSwatch } from "@/components/qr-produccion/qr-style/swatches";
import { Alert, Button, ButtonBase, Checkbox, FormControlLabel, MenuItem, TextField } from "@/components/qr-produccion/ui";
import { saveUniversalQr } from "@/services/qr-produccion/app/universal-client";
import { describeLayoutWarning } from "@/services/qr-produccion/errors/messages.es";
import { qrStyleWarnings, resolveStyleColors } from "@/services/qr-produccion/qr-style";
import { DEFAULT_QR_STYLE, type QrStyle } from "@/services/qr-produccion/schemas/qr-style";
import { buildPayloadString, DEFAULT_UNIVERSAL_DATA, safeMatrixOf, UNIVERSAL_BASE_COLORS, universalQrSvg, type QrPayloadType, type UniversalQrData, type WifiPayloadData } from "@/services/qr-produccion/universal-qr/payload-builders";
import type { HexColor } from "@/types";

import styles from "./UniversalGeneratorScreen.module.css";

const OUTLINES: ShapeOption<QrStyle["outline"]>[] = [
  { value: "square", label: "Cuadrado", icon: <OutlineSwatch shape="square" /> },
  { value: "circle", label: "Círculo", icon: <OutlineSwatch shape="circle" /> },
];
const MODULES: ShapeOption<QrStyle["modules"]>[] = [
  { value: "square", label: "Cuadrado", icon: <ModuleSwatch shape="square" /> },
  { value: "rounded", label: "Redondeado", icon: <ModuleSwatch shape="rounded" /> },
  { value: "extra-rounded", label: "Muy redondeado", icon: <ModuleSwatch shape="extra-rounded" /> },
  { value: "dots", label: "Puntos", icon: <ModuleSwatch shape="dots" /> },
  { value: "classy", label: "Hoja", icon: <ModuleSwatch shape="classy" /> },
  { value: "classy-rounded", label: "Hoja suave", icon: <ModuleSwatch shape="classy-rounded" /> },
];
const EYE_NAMES = { square: "Cuadrado", rounded: "Redondeado", circle: "Círculo" } as const;
const EYE_FRAMES: ShapeOption<QrStyle["eyeFrame"]>[] = (["square", "rounded", "circle"] as const).map((value) => ({ value, label: EYE_NAMES[value], icon: <EyeFrameSwatch shape={value} /> }));
const EYE_BALLS: ShapeOption<QrStyle["eyeBall"]>[] = (["square", "rounded", "circle"] as const).map((value) => ({ value, label: EYE_NAMES[value], icon: <EyeBallSwatch shape={value} /> }));

const PAYLOAD_TYPES: { id: QrPayloadType; label: string; hint: string; icon: ReactNode }[] = [
  { id: "url", label: "Página web", hint: "Menú, sitio o documento", icon: <Link size={18} /> },
  { id: "wifi", label: "Red Wi-Fi", hint: "Conectar sin escribir clave", icon: <Wifi size={18} /> },
  { id: "whatsapp", label: "WhatsApp", hint: "Iniciar chat directo", icon: <MessageCircle size={18} /> },
  { id: "vcard", label: "Contacto", hint: "Guardar número en agenda", icon: <Contact size={18} /> },
  { id: "email", label: "Correo", hint: "Enviar un mensaje rápido", icon: <Mail size={18} /> },
  { id: "text", label: "Texto libre", hint: "Nota, clave o referencia", icon: <StickyNote size={18} /> },
];

const GUIDE = [
  { title: "Elige qué abrirá el QR", text: "Una página web, el Wi-Fi, un chat de WhatsApp, un contacto, un correo o un texto." },
  { title: "Personaliza estilo, color y logo", text: "La forma de las esquinas, los colores y el logo central, igual que en el resto de tus piezas." },
  { title: "Descárgalo o guárdalo", text: "Como vector (SVG): listo para imprenta, grabado o Illustrator. También puedes guardarlo en Proyectos para retomarlo después." },
];

/** QR suelto (URL, Wi-Fi, WhatsApp, contacto, correo o texto) con el mismo estilo del módulo; se descarga en SVG y se archiva saneado en el servidor. */
export function UniversalGeneratorScreen({ saver }: { saver?: QuickSaver } = {}) {
  const [data, setData] = useState<UniversalQrData>(saver?.initial?.data ?? DEFAULT_UNIVERSAL_DATA);
  const [style, setStyle] = useState<QrStyle>(saver?.initial?.style ?? DEFAULT_QR_STYLE);
  const [name, setName] = useState(saver?.initial?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [showGuide, setShowGuide] = useState(true);

  const payload = useMemo(() => buildPayloadString(data), [data]);
  const matrix = useMemo(() => safeMatrixOf(payload), [payload]);
  const colors = useMemo(() => resolveStyleColors(style, UNIVERSAL_BASE_COLORS), [style]);
  const warnings = useMemo(() => qrStyleWarnings(style, colors, matrix.length), [style, colors, matrix.length]);
  const sceneSvg = useMemo(() => universalQrSvg(matrix, style), [matrix, style]);

  const updateStyle = (patch: Partial<QrStyle>) => setStyle((prev) => ({ ...prev, ...patch }));
  const updateColors = (patch: Partial<QrStyle["colors"]>) => setStyle((prev) => ({ ...prev, colors: { ...prev.colors, ...patch } }));
  const set = <K extends Exclude<keyof UniversalQrData, "type">>(key: K, value: UniversalQrData[K]) => setData((prev) => ({ ...prev, [key]: value }));
  const setIn = <K extends "wifi" | "vcard" | "whatsapp" | "email">(key: K, patch: Partial<UniversalQrData[K]>) => setData((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  const customized = JSON.stringify(style) !== JSON.stringify(DEFAULT_QR_STYLE);

  const download = () => {
    const url = URL.createObjectURL(new Blob([sceneSvg], { type: "image/svg+xml;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-${data.type}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    // Se archiva como los QR de producción; si falla, la descarga ya se hizo.
    void saveUniversalQr(sceneSvg, data.type).catch(() => undefined);
  };

  const defaultName = `QR rápido · ${PAYLOAD_TYPES.find((t) => t.id === data.type)?.label ?? ""}`;
  const saveToProjects = async () => {
    setSaving(true);
    try {
      await saver?.save((name.trim() || defaultName).slice(0, 200), data, style);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.root}>
      {showGuide ? (
        <section aria-labelledby="universal-guide-title" className={styles.guide}>
          <div className={styles.guideHead}>
            <h2 id="universal-guide-title" className={styles.guideTitle}>
              <CircleQuestionMark size={18} aria-hidden className={styles.accent} />
              ¿Cómo funciona? Crea tu QR en 3 pasos
            </h2>
            <Button size="small" onClick={() => setShowGuide(false)}>Ocultar guía</Button>
          </div>
          <ol className={styles.guideSteps}>
            {GUIDE.map((step) => (
              <li key={step.title} className={styles.guideStep}>
                <p className={styles.guideStepTitle}>{step.title}</p>
                <p className={styles.muted}>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <div className={styles.guideToggle}>
          <Button size="small" variant="outlined" startIcon={<CircleQuestionMark size={18} />} onClick={() => setShowGuide(true)}>Ver guía rápida</Button>
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.controls}>
          <Panel title="1. ¿Qué quieres compartir?" description="Elige una opción y escribe la información. El QR se actualiza mientras escribes.">
            <div role="radiogroup" aria-label="Tipo de código QR" className={styles.types}>
              {PAYLOAD_TYPES.map((item) => {
                const selected = data.type === item.id;
                return (
                  <ButtonBase key={item.id} role="radio" aria-checked={selected} aria-label={item.label} onClick={() => setData((prev) => ({ ...prev, type: item.id }))} className={`${styles.type} ${selected ? styles.typeSelected : ""}`.trim()}>
                    <span aria-hidden className={styles.typeIcon}>{item.icon}</span>
                    <span className={styles.typeLabel}>{item.label}</span>
                    <span className={styles.muted}>{item.hint}</span>
                  </ButtonBase>
                );
              })}
            </div>

            <div className={styles.fields}>
              {data.type === "url" ? (
                <TextField label="Dirección de la página web" placeholder="https://ejemplo.com/menu" type="url" value={data.url} onChange={(e) => set("url", e.target.value)} fullWidth size="small" helperText="Pega el link de tu menú, página o documento." />
              ) : null}

              {data.type === "wifi" ? (
                <div className={styles.grid2}>
                  <TextField label="Nombre de la red Wi-Fi" placeholder="Ej. Invitados_Hotel" value={data.wifi.ssid} onChange={(e) => setIn("wifi", { ssid: e.target.value })} fullWidth size="small" />
                  <TextField select label="¿Tiene contraseña?" value={data.wifi.encryption} onChange={(e) => setIn("wifi", { encryption: e.target.value as WifiPayloadData["encryption"] })} fullWidth size="small">
                    <MenuItem value="WPA">Sí (WPA/WPA2, la normal)</MenuItem>
                    <MenuItem value="nopass">No, es una red abierta</MenuItem>
                    <MenuItem value="WEP">Sí (WEP, antigua)</MenuItem>
                  </TextField>
                  {data.wifi.encryption !== "nopass" ? (
                    <TextField className={styles.span2} label="Contraseña del Wi-Fi" placeholder="Escribe la contraseña exacta" value={data.wifi.password} onChange={(e) => setIn("wifi", { password: e.target.value })} fullWidth size="small" />
                  ) : null}
                  <FormControlLabel className={styles.span2} control={<Checkbox checked={data.wifi.hidden} onChange={(_e, hidden) => setIn("wifi", { hidden })} />} label="Es una red Wi-Fi oculta" />
                </div>
              ) : null}

              {data.type === "vcard" ? (
                <div className={styles.grid2}>
                  <TextField label="Nombre" value={data.vcard.firstName} onChange={(e) => setIn("vcard", { firstName: e.target.value })} fullWidth size="small" />
                  <TextField label="Apellido" value={data.vcard.lastName} onChange={(e) => setIn("vcard", { lastName: e.target.value })} fullWidth size="small" />
                  <TextField label="Teléfono o celular" type="tel" value={data.vcard.phone} onChange={(e) => setIn("vcard", { phone: e.target.value })} fullWidth size="small" />
                  <TextField label="Correo electrónico" type="email" value={data.vcard.email} onChange={(e) => setIn("vcard", { email: e.target.value })} fullWidth size="small" />
                  <TextField label="Empresa o lugar" value={data.vcard.organization} onChange={(e) => setIn("vcard", { organization: e.target.value })} fullWidth size="small" />
                  <TextField label="Puesto o área" value={data.vcard.title} onChange={(e) => setIn("vcard", { title: e.target.value })} fullWidth size="small" />
                  <TextField className={styles.span2} label="Página web (opcional)" type="url" value={data.vcard.website} onChange={(e) => setIn("vcard", { website: e.target.value })} fullWidth size="small" />
                </div>
              ) : null}

              {data.type === "whatsapp" ? (
                <>
                  <TextField label="Número de WhatsApp (con código de país)" placeholder="Ej. 5215512345678" type="tel" value={data.whatsapp.phone} onChange={(e) => setIn("whatsapp", { phone: e.target.value })} fullWidth size="small" helperText="Empieza con el código de país, sin el signo + (52 para México)." />
                  <TextField label="Mensaje listo para enviar (opcional)" placeholder="Hola, me gustaría pedir información…" value={data.whatsapp.message} onChange={(e) => setIn("whatsapp", { message: e.target.value })} multiline rows={2} fullWidth size="small" />
                </>
              ) : null}

              {data.type === "email" ? (
                <>
                  <TextField label="Correo que recibirá el mensaje" placeholder="contacto@ejemplo.com" type="email" value={data.email.to} onChange={(e) => setIn("email", { to: e.target.value })} fullWidth size="small" />
                  <TextField label="Asunto del correo" value={data.email.subject} onChange={(e) => setIn("email", { subject: e.target.value })} fullWidth size="small" />
                  <TextField label="Mensaje escrito por defecto" value={data.email.body} onChange={(e) => setIn("email", { body: e.target.value })} multiline rows={2} fullWidth size="small" />
                </>
              ) : null}

              {data.type === "text" ? (
                <TextField label="Texto o nota" value={data.text} onChange={(e) => set("text", e.target.value)} multiline rows={3} fullWidth size="small" />
              ) : null}
            </div>
          </Panel>

          <Panel
            title="2. Forma y esquinas"
            description="El contorno, la forma de los módulos y de los tres cuadros de las esquinas."
            actions={customized ? <Button size="small" variant="outlined" startIcon={<RotateCcw size={18} />} onClick={() => setStyle(structuredClone(DEFAULT_QR_STYLE))}>Restablecer al QR clásico</Button> : undefined}
          >
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Contorno</span>
              <ShapePicker label="Contorno del QR" value={style.outline} options={OUTLINES} onChange={(outline) => updateStyle({ outline })} />
            </div>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Módulos</span>
              <ShapePicker label="Forma de los módulos" value={style.modules} options={MODULES} onChange={(modules) => updateStyle({ modules })} />
            </div>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Marco de las esquinas</span>
              <ShapePicker label="Forma del marco de las esquinas" value={style.eyeFrame} options={EYE_FRAMES} onChange={(eyeFrame) => updateStyle({ eyeFrame })} />
            </div>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Centro de las esquinas</span>
              <ShapePicker label="Forma del centro de las esquinas" value={style.eyeBall} options={EYE_BALLS} onChange={(eyeBall) => updateStyle({ eyeBall })} />
            </div>
          </Panel>

          <Panel title="3. Colores" description="Usa colores oscuros sobre un fondo claro: así lo leen todos los celulares.">
            <ColorField label="Módulos" value={colors.modules} custom={style.colors.modules !== null} autoLabel="Negro (#000000)" onChange={(c: HexColor) => updateColors({ modules: c })} onReset={() => updateColors({ modules: null })} />
            <ColorField label="Marco de las esquinas" value={colors.eyeFrame} custom={style.colors.eyeFrame !== null} autoLabel="Igual que los módulos" onChange={(c: HexColor) => updateColors({ eyeFrame: c })} onReset={() => updateColors({ eyeFrame: null })} />
            <ColorField label="Centro de las esquinas" value={colors.eyeBall} custom={style.colors.eyeBall !== null} autoLabel="Igual que el marco" onChange={(c: HexColor) => updateColors({ eyeBall: c })} onReset={() => updateColors({ eyeBall: null })} />
            <ColorField label="Fondo" value={colors.background} custom={style.colors.background !== null} autoLabel="Blanco (#FFFFFF)" onChange={(c: HexColor) => updateColors({ background: c })} onReset={() => updateColors({ background: null })} />
          </Panel>

          <Panel title="4. Logo" description="Un SVG al centro del QR. Se sigue leyendo gracias a la corrección de errores, mientras el logo no sea demasiado grande.">
            <LogoControls logo={style.logo} disabled={false} onChange={(logo) => updateStyle({ logo })} />
          </Panel>
        </div>

        <div className={styles.side}>
          <Panel title="Vista previa" description="Apunta la cámara de tu celular a la pantalla para probarlo antes de descargar.">
            <div className={styles.frame}>
              <img src={svgDataUrl(sceneSvg)} alt="Vista previa de tu código QR" data-testid="universal-qr-preview" className={styles.qr} draggable={false} />
            </div>
            {warnings.length === 0 ? (
              <p className={styles.ok}>
                <CircleCheck size={18} aria-hidden className={styles.success} />
                Buen contraste para leerse, incluso con logo al centro
              </p>
            ) : null}
            <Button variant="contained" size="large" fullWidth startIcon={<Download size={18} />} onClick={download}>
              Descargar vector (SVG)
            </Button>
            {saver?.available ? (
              <div className={styles.save}>
                <TextField label="Nombre en Proyectos" placeholder={defaultName} value={name} onChange={(e) => setName(e.target.value)} fullWidth size="small" />
                <Button variant="outlined" size="large" fullWidth startIcon={<FolderOpen size={18} />} onClick={saveToProjects} disabled={saving}>
                  {saver.id ? "Actualizar en Proyectos" : "Guardar en Proyectos"}
                </Button>
              </div>
            ) : null}
            {warnings.map((warning, i) => (
              <Alert key={i} severity={"level" in warning && warning.level === "block" ? "error" : "warning"}>
                {describeLayoutWarning(warning)}
              </Alert>
            ))}
          </Panel>
        </div>
      </div>
    </div>
  );
}
