export const sampleMasterYaml = `version: 1
sections:
  - key: MR_MS
    name: RM muscoloscheletrica
    items:
      - key: MR_knee
        displayName: RM ginocchio
        modality: MR
        bodyPart: knee
        orderCode: MR_KNEE_STD
        required: [laterality, contrast, indication]
        askOrder: [laterality, contrast, indication]
        defaults: { contrast: none }
        synonyms: ["rm ginocchio", "risonanza ginocchio", "mri knee"]
        tags: ["articolare", "traumatologia"]
        version: "1.0.0"
      - key: MR_shoulder
        displayName: RM spalla
        modality: MR
        bodyPart: shoulder
        orderCode: MR_SHOULDER_STD
        required: [laterality, contrast, indication]
        askOrder: [laterality, contrast, indication]
        defaults: { contrast: none }
        synonyms: ["rm spalla", "mri shoulder"]
        tags: ["articolare", "traumatologia"]
        version: "1.0.0"
  - key: CT_ABD
    name: TC addome
    items:
      - key: CT_abdomen
        displayName: TC addome
        modality: CT
        bodyPart: abdomen
        orderCode: CT_ABD_CONTR
        required: [contrast, indication, egfr]
        askOrder: [contrast, indication, egfr]
        defaults: { contrast: iodine }
        synonyms: ["tac addome", "tc addome", "ct abdomen"]
        tags: ["addominale", "oncologia"]
        version: "1.0.0"
  - key: XR_BASE
    name: Radiologia di base
    items:
      - key: XR_chest
        displayName: RX torace
        modality: XR
        bodyPart: chest
        orderCode: XR_CHEST_2V
        required: [indication]
        askOrder: [indication]
        synonyms: ["rx torace", "raggi torace", "radiografia torace", "xray chest"]
        tags: ["base", "pneumologia"]
        version: "1.0.0"`;

export const sampleTenantManifestYaml = `tenantId: clinica_san_luca
catalogVersion: 1
include:
  - section: MR_MS
  - item: CT_abdomen
exclude:
  - item: MR_shoulder
overrides:
  - key: MR_knee
    askOrder: [laterality, indication, contrast]
    defaults: { contrast: none }
recognitionPolicy: recognize-all
messages:
  notHandledTitle: "Esame non disponibile in questa sede"
  notHandledBody: "Hai chiesto {{exam}}. Possiamo proporre: {{alternatives}}."`;