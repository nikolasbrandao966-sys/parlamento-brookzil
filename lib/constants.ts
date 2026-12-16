export const SITE_NAME = "Parlamento Brookzil";
export const SITE_TAGLINE = "RP Político · Brookhaven";

export const HOUSES = ["CAMARA", "SENADO", "ASSEMBLEIA"] as const;
export type House = (typeof HOUSES)[number];

export const ROLES = ["ADMIN", "DEPUTADO_FEDERAL", "SENADOR", "DEPUTADO_ESTADUAL"] as const;
export type Role = (typeof ROLES)[number];

export const PARLIAMENTARY_ROLES = ["DEPUTADO_FEDERAL", "SENADOR", "DEPUTADO_ESTADUAL"] as const;
export type ParliamentaryRole = (typeof PARLIAMENTARY_ROLES)[number];

export const PROPOSAL_TYPES = ["PL", "PLP", "PEC", "EMENDA", "REQ"] as const;
export type ProposalType = (typeof PROPOSAL_TYPES)[number];

export const PROPOSAL_STATUSES = [
  "RASCUNHO",
  "PROTOCOLADO",
  "EM_PAUTA",
  "EM_VOTACAO",
  "APROVADO",
  "REJEITADO",
  "PROMULGADA",
] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export const POSITIONS = ["PRESIDENTE", "VICE_PRESIDENTE", "PRIMEIRO_SECRETARIO", "SEGUNDO_SECRETARIO"] as const;
export type Position = (typeof POSITIONS)[number];

export const VOTE_CHOICES = ["SIM", "NAO", "ABSTENCAO"] as const;
export type VoteChoice = (typeof VOTE_CHOICES)[number];

export const USER_STATUSES = ["PENDENTE", "ATIVO", "REJEITADO"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

type HouseInfo = {
  name: string;
  shortName: string;
  role: ParliamentaryRole;
  rolePlural: string;
  description: string;
  color: string;
  softColor: string;
};

export const HOUSE_INFO: Record<House, HouseInfo> = {
  CAMARA: {
    name: "Câmara dos Deputados",
    shortName: "Câmara",
    role: "DEPUTADO_FEDERAL",
    rolePlural: "Deputados Federais",
    description:
      "Casa de representação do povo de Brookhaven. Recebe e revisa proposições, elege sua Mesa Diretora e vota a pauta definida pela Presidência.",
    color: "#1f6b4a",
    softColor: "#e6f2ec",
  },
  SENADO: {
    name: "Senado Federal",
    shortName: "Senado",
    role: "SENADOR",
    rolePlural: "Senadores",
    description:
      "Casa de representação dos estados. Revisa as proposições aprovadas na Câmara, apresenta suas próprias matérias e elege sua Mesa Diretora.",
    color: "#1d4e89",
    softColor: "#e7eff9",
  },
  ASSEMBLEIA: {
    name: "Assembleia Legislativa",
    shortName: "Assembleia",
    role: "DEPUTADO_ESTADUAL",
    rolePlural: "Deputados Estaduais",
    description:
      "Casa estadual de Brookhaven. Deputados Estaduais apresentam e votam proposições de interesse regional em turno único.",
    color: "#9a5b13",
    softColor: "#fbf0e1",
  },
};

export const ROLE_INFO: Record<Role, { label: string; shortLabel: string; house: House | null }> = {
  ADMIN: { label: "Administrador", shortLabel: "Admin", house: null },
  DEPUTADO_FEDERAL: { label: "Deputado(a) Federal", shortLabel: "Dep. Federal", house: "CAMARA" },
  SENADOR: { label: "Senador(a)", shortLabel: "Senador(a)", house: "SENADO" },
  DEPUTADO_ESTADUAL: { label: "Deputado(a) Estadual", shortLabel: "Dep. Estadual", house: "ASSEMBLEIA" },
};

export function houseForRole(role: Role): House | null {
  return ROLE_INFO[role].house;
}

/** Devolve "na Câmara", "no Senado" ou "na Assembleia" para nome curto ou completo. */
export function housePlace(name: string): string {
  return name.startsWith("Senado") ? `no ${name}` : `na ${name}`;
}

/** Devolve "da Câmara", "do Senado" ou "da Assembleia" para nome curto ou completo. */
export function houseOf(name: string): string {
  return name.startsWith("Senado") ? `do ${name}` : `da ${name}`;
}

export function roleForHouse(house: House): ParliamentaryRole {
  return HOUSE_INFO[house].role;
}

export const TYPE_INFO: Record<
  ProposalType,
  { label: string; shortDescription: string; fullDescription: string }
> = {
  PL: {
    label: "Projeto de Lei",
    shortDescription: "Lei ordinária",
    fullDescription:
      "Matéria legislativa comum. Em âmbito federal, após aprovação na casa de origem, segue para revisão da outra casa.",
  },
  PLP: {
    label: "Projeto de Lei Complementar",
    shortDescription: "Lei complementar",
    fullDescription:
      "Disciplina matérias que exigem lei complementar. Em âmbito federal, passa pela casa de origem e pela casa revisora.",
  },
  PEC: {
    label: "Proposta de Emenda à Constituição",
    shortDescription: "Emenda constitucional",
    fullDescription:
      "Altera a Constituição. Exige 3/5 de votos favoráveis dos membros da casa em cada votação. Em âmbito federal, passa pelas duas casas.",
  },
  EMENDA: {
    label: "Emenda Parlamentar",
    shortDescription: "Emenda orçamentária",
    fullDescription:
      "Destina recursos orçamentários a programas e obras de interesse público. Em âmbito federal, tramita pelas duas casas.",
  },
  REQ: {
    label: "Requerimento",
    shortDescription: "Requerimento parlamentar",
    fullDescription:
      "Solicita audiência pública, informação ou providência. É votado apenas na casa de origem.",
  },
};

export const STATUS_INFO: Record<
  ProposalStatus,
  { label: string; tone: "neutral" | "info" | "warning" | "danger" | "success" | "gold"; description: string }
> = {
  RASCUNHO: { label: "Rascunho", tone: "neutral", description: "Ainda não foi protocolada." },
  PROTOCOLADO: {
    label: "Protocolado",
    tone: "info",
    description: "Aguardando inclusão na pauta pelo Presidente da casa.",
  },
  EM_PAUTA: { label: "Em pauta", tone: "warning", description: "Incluída na pauta da sessão." },
  EM_VOTACAO: { label: "Em votação", tone: "danger", description: "Aberta para votação dos parlamentares." },
  APROVADO: { label: "Aprovado", tone: "success", description: "Aprovação concluída." },
  REJEITADO: { label: "Rejeitado", tone: "danger", description: "Rejeitado pelo plenário." },
  PROMULGADA: { label: "Promulgada", tone: "gold", description: "Emenda constitucional aprovada e promulgada." },
};

export const POSITION_INFO: Record<Position, { label: string; shortLabel: string; description: string }> = {
  PRESIDENTE: {
    label: "Presidente",
    shortLabel: "Presidência",
    description: "Define a pauta, abre e encerra votações e dirige as sessões da casa.",
  },
  VICE_PRESIDENTE: {
    label: "Vice-Presidente",
    shortLabel: "Vice-presidência",
    description: "Substitui o Presidente e pode pautar e conduzir votações.",
  },
  PRIMEIRO_SECRETARIO: {
    label: "1º Secretário",
    shortLabel: "1ª Secretaria",
    description: "Auxilia na organização das sessões e na leitura das matérias.",
  },
  SEGUNDO_SECRETARIO: {
    label: "2º Secretário",
    shortLabel: "2ª Secretaria",
    description: "Auxilia a Mesa Diretora e substitui o 1º Secretário quando necessário.",
  },
};

export const VOTE_INFO: Record<VoteChoice, { label: string; tone: string }> = {
  SIM: { label: "Sim", tone: "sim" },
  NAO: { label: "Não", tone: "nao" },
  ABSTENCAO: { label: "Abstenção", tone: "abstencao" },
};

export const USER_STATUS_INFO: Record<UserStatus, { label: string; tone: string }> = {
  PENDENTE: { label: "Aguardando aprovação", tone: "warning" },
  ATIVO: { label: "Ativo", tone: "success" },
  REJEITADO: { label: "Rejeitado", tone: "danger" },
};

export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export const UF_NAMES: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

export const DEMO_ACCOUNTS = [
  {
    label: "Administrador",
    description: "Aprova contas e organiza partidos e eleições",
    email: "admin@brookzil.gov",
    password: "Admin@2026",
  },
  {
    label: "Presidente da Câmara",
    description: "Ricardo Almeida · UB-SP · pauta e abre votações",
    email: "ricardo.almeida@brookzil.gov",
    password: "demo1234",
  },
  {
    label: "Deputada Federal",
    description: "Helena Duarte · MP-RJ · líder partidária e candidata",
    email: "helena.duarte@brookzil.gov",
    password: "demo1234",
  },
  {
    label: "Presidente do Senado",
    description: "Bruno Tavares · AL-RJ · pauta e abre votações",
    email: "bruno.tavares@brookzil.gov",
    password: "demo1234",
  },
  {
    label: "Deputada Estadual",
    description: "Larissa Campos · UB-SP · preside a Assembleia",
    email: "larissa.campos@brookzil.gov",
    password: "demo1234",
  },
  {
    label: "Conta pendente",
    description: "João Pedro Martins · aguardando aprovação do admin",
    email: "joao.martins@brookzil.gov",
    password: "demo1234",
  },
] as const;

export const MIN_PASSWORD_LENGTH = 6;
export const SESSION_DAYS = 7;
