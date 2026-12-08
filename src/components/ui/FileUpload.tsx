import { useRef, useState } from "react";
import { CheckIcon, ExclamationCircleIcon, ExportIcon } from "./icons";
import "../../styles/components/fileUpload.scss";

interface FileUploadProps {
  onFile: (file: File) => void;
  accept?: string;
  maxSize?: number;
  disabled?: boolean;
  error?: string;
  success?: string;
  label?: string;
  hint?: string;
}

// Vrai si le nom de fichier correspond à l'un des types acceptés (« .pdf », « .csv,.xlsx »…).
// Sans `accept`, tout est accepté — même sémantique que l'attribut natif.
function extensionAcceptee(nom: string, accept?: string): boolean {
  if (!accept) return true;
  const minuscule = nom.toLowerCase();
  return accept
    .split(",")
    .map((type) => type.trim().toLowerCase())
    .filter(Boolean)
    .some((type) => (type.startsWith(".") ? minuscule.endsWith(type) : true));
}

function FileUpload({
  onFile,
  accept,
  maxSize,
  disabled = false,
  error,
  success,
  label = "Dépose ton fichier",
  hint,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  // Fichier glissé au mauvais format : message affiché à la place de l'aide, jusqu'au prochain essai.
  const [dropRefuse, setDropRefuse] = useState(false);

  const handleFile = (file: File) => {
    if (disabled || success) return;
    onFile(file);
  };

  const handleClick = () => {
    if (disabled || success) return;
    setDropRefuse(false);
    inputRef.current?.click();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleClick();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (disabled || success) return;
    setDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || success) return;
    const file = e.dataTransfer.files?.[0];
    // Un fichier glissé échappe au filtre du sélecteur natif (`accept`) : on l'applique ici, sinon
    // un JPEG déposé serait accepté en silence, et refusé seulement au moment de l'enregistrement.
    if (file && !extensionAcceptee(file.name, accept)) {
      setDropRefuse(true);
      return;
    }
    setDropRefuse(false);
    if (file) handleFile(file);
  };

  const refusMessage = dropRefuse && accept ? `Format refusé : ${accept} uniquement.` : null;
  const messageErreur = error ?? refusMessage ?? undefined;
  const displayLabel = messageErreur ? messageErreur : success && !error ? success : label;

  const classes = [
    "file-upload",
    dragging ? "file-upload--dragging" : "",
    messageErreur ? "file-upload--error" : "",
    success && !error ? "file-upload--success" : "",
    disabled ? "file-upload--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const icon = messageErreur ? (
    <ExclamationCircleIcon />
  ) : success && !error ? (
    <CheckIcon />
  ) : (
    <ExportIcon />
  );

  const maxSizeHint = maxSize
    ? `Taille maximale : ${(maxSize / (1024 * 1024)).toFixed(0)} Mo`
    : undefined;
  const displayHint = hint ?? maxSizeHint;

  return (
    <div
      className={classes}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      tabIndex={disabled || success ? -1 : 0}
      role="button"
      aria-disabled={disabled}
    >
      <input
        ref={inputRef}
        type="file"
        className="file-upload__input"
        accept={accept}
        onChange={handleInputChange}
        disabled={disabled}
        tabIndex={-1}
      />
      <span className="file-upload__icon">{icon}</span>
      <span className="file-upload__label">{displayLabel}</span>
      {displayHint && !messageErreur && !success && (
        <span className="file-upload__hint">{displayHint}</span>
      )}
    </div>
  );
}

export default FileUpload;
