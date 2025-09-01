import { MasterCatalog } from './types';

export const sampleMasterCatalog: MasterCatalog = {
  version: 1,
  sections: [
    {
      key: "CT_MS",
      name: "TC muscoloscheletrica",
      items: [
        {
          key: "CT_knee_right_contrast",
          displayName: "TC ginocchio destro con contrasto",
          modality: "CT",
          bodyPart: "knee",
          orderCode: "CT_KNEE_R_CONTR",
          required: ["laterality", "contrast", "indication"],
          askOrder: ["laterality", "contrast", "indication"],
          defaults: { laterality: "right", contrast: "yes" },
          synonyms: ["tac ginocchio destro", "tc ginocchio dx", "ct knee right"],
          tags: ["articolare", "traumatologia"],
          version: "1.0.0"
        },
        {
          key: "CT_knee_right_no_contrast",
          displayName: "TC ginocchio destro senza contrasto",
          modality: "CT",
          bodyPart: "knee",
          orderCode: "CT_KNEE_R_NO",
          required: ["laterality", "contrast", "indication"],
          askOrder: ["laterality", "contrast", "indication"],
          defaults: { laterality: "right", contrast: "no" },
          synonyms: ["tac ginocchio destro", "tc ginocchio dx", "ct knee right"],
          tags: ["articolare", "traumatologia"],
          version: "1.0.0"
        },
        {
          key: "CT_knee_left_contrast",
          displayName: "TC ginocchio sinistro con contrasto",
          modality: "CT",
          bodyPart: "knee",
          orderCode: "CT_KNEE_L_CONTR",
          required: ["laterality", "contrast", "indication"],
          askOrder: ["laterality", "contrast", "indication"],
          defaults: { laterality: "left", contrast: "yes" },
          synonyms: ["tac ginocchio sinistro", "tc ginocchio sx", "ct knee left"],
          tags: ["articolare", "traumatologia"],
          version: "1.0.0"
        },
        {
          key: "CT_knee_left_no_contrast",
          displayName: "TC ginocchio sinistro senza contrasto",
          modality: "CT",
          bodyPart: "knee",
          orderCode: "CT_KNEE_L_NO",
          required: ["laterality", "contrast", "indication"],
          askOrder: ["laterality", "contrast", "indication"],
          defaults: { laterality: "left", contrast: "no" },
          synonyms: ["tac ginocchio sinistro", "tc ginocchio sx", "ct knee left"],
          tags: ["articolare", "traumatologia"],
          version: "1.0.0"
        }
      ]
    },
    {
      key: "MR_MS",
      name: "RM muscoloscheletrica",
      items: [
        {
          key: "MR_knee_right",
          displayName: "RM ginocchio destro",
          modality: "MR",
          bodyPart: "knee",
          orderCode: "MR_KNEE_R",
          required: ["laterality", "indication"],
          askOrder: ["laterality", "indication"],
          defaults: { laterality: "right" },
          synonyms: ["rm ginocchio destro", "risonanza ginocchio dx", "mri knee right"],
          tags: ["articolare", "traumatologia"],
          version: "1.0.0"
        },
        {
          key: "MR_knee_left",
          displayName: "RM ginocchio sinistro",
          modality: "MR",
          bodyPart: "knee",
          orderCode: "MR_KNEE_L",
          required: ["laterality", "indication"],
          askOrder: ["laterality", "indication"],
          defaults: { laterality: "left" },
          synonyms: ["rm ginocchio sinistro", "risonanza ginocchio sx", "mri knee left"],
          tags: ["articolare", "traumatologia"],
          version: "1.0.0"
        }
      ]
    },
    {
      key: "CT_ABD",
      name: "TC addome",
      items: [
        {
          key: "CT_abdomen_contrast",
          displayName: "TC addome con contrasto",
          modality: "CT",
          bodyPart: "abdomen",
          orderCode: "CT_ABD_CONTR",
          required: ["contrast", "indication", "egfr"],
          askOrder: ["contrast", "indication", "egfr"],
          defaults: { contrast: "yes" },
          synonyms: ["tac addome", "tc addome", "ct abdomen"],
          tags: ["addominale", "oncologia"],
          version: "1.0.0"
        }
      ]
    }
  ]
};