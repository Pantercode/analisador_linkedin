from typing import Literal

from pydantic import BaseModel, Field

Status = Literal["otimo", "bom", "atencao", "critico"]


class AvaliacaoSecao(BaseModel):
    nome: str = Field(description="Nome da seção do perfil, ex.: Headline, Sobre, Experiência")
    nota: int = Field(ge=0, le=100, description="Nota de 0 a 100 para a seção")
    status: Status = Field(description="otimo (>=85), bom (70-84), atencao (50-69), critico (<50)")
    diagnostico: str = Field(description="O que está acontecendo nessa seção hoje, em 1-3 frases")
    melhorias: list[str] = Field(description="Ações concretas e específicas para melhorar a seção")


class Indicadores(BaseModel):
    encontrabilidade: int = Field(ge=0, le=100, description="Chance de aparecer nas buscas de recrutadores (palavras-chave, cargo, localização)")
    clareza: int = Field(ge=0, le=100, description="Quão rápido dá para entender quem a pessoa é e o que entrega")
    prova_de_resultados: int = Field(ge=0, le=100, description="Quanto o perfil mostra números, resultados e entregas concretas")
    aderencia_ao_cargo: int = Field(ge=0, le=100, description="Aderência ao cargo-alvo, ou à área atual se não houver cargo-alvo")


class PontoForte(BaseModel):
    titulo: str = Field(description="O ponto forte em poucas palavras")
    evidencia: str = Field(description="Trecho ou fato do perfil que comprova esse ponto forte")


class AreaDeForca(BaseModel):
    area: str = Field(description="Área de força, ex.: Competências técnicas, Experiência prática, Formação, Liderança, Resultados")
    percentual: int = Field(ge=1, le=100, description="Peso dessa área no valor total do perfil")


class SkillAMelhorar(BaseModel):
    skill: str = Field(description="Nome curto da competência")
    nivel_atual: int = Field(ge=0, le=100, description="Quanto o perfil demonstra essa competência hoje")
    nivel_esperado: int = Field(ge=0, le=100, description="Nível que o mercado espera para o cargo-alvo")
    como_desenvolver: str = Field(description="Como desenvolver e, principalmente, como evidenciar isso no perfil, em 1 frase")


class PassagemEmpresa(BaseModel):
    empresa: str
    cargo: str = Field(description="Cargo principal ou último cargo nessa empresa")
    periodo: str = Field(description="Período como aparece no perfil, ex.: jan 2021 - atual")
    anos: float = Field(ge=0, le=60, description="Tempo na empresa em anos, com uma casa decimal")
    atual: bool = Field(description="true se a pessoa ainda trabalha nessa empresa")
    setor: str = Field(description="Setor da empresa em até 3 palavras, ex.: Varejo, Tecnologia financeira; string vazia se desconhecido")
    descricao_empresa: str = Field(description="O que a empresa faz, setor e porte, em 1-2 frases")
    atuacao: str = Field(description="O que a pessoa fez nessa empresa, segundo o perfil, em 1-2 frases")
    destaque: str = Field(description="Principal resultado ou aprendizado dessa passagem; se o perfil não mostra, diga o que deveria ser destacado")
    titulo_capitulo: str = Field(description="Título curto para esse capítulo da carreira, ex.: Onde tudo começou, A virada para dados")
    descricao_sugerida: str = Field(description="Descrição dessa experiência reescrita para o LinkedIn, pronta para colar, com 3 a 5 linhas iniciadas por verbo de ação")


class CargoCompativel(BaseModel):
    cargo: str
    aderencia: int = Field(ge=0, le=100)


class IdeiaDePost(BaseModel):
    tema: str = Field(description="Tema do post")
    gancho: str = Field(description="Primeira frase do post, pronta para usar")


class AcaoPlano(BaseModel):
    acao: str = Field(description="Ação objetiva, começando com verbo no imperativo")
    impacto: Literal["alto", "medio", "baixo"]
    esforco: Literal["rapido", "medio", "demorado"]


class AnaliseLinkedIn(BaseModel):
    nome: str = Field(description="Nome da pessoa, ou string vazia se não identificado")
    headline_atual: str = Field(description="Headline atual do perfil, ou string vazia")
    nota_geral: int = Field(ge=0, le=100, description="Nota geral do perfil de 0 a 100")
    resumo: str = Field(description="Diagnóstico geral em 2-4 frases, direto e sem elogios vazios")
    primeira_impressao: str = Field(description="O que um recrutador pensa nos primeiros 6 segundos olhando o perfil, em primeira pessoa, 1-2 frases")
    indicadores: Indicadores
    pontos_fortes: list[PontoForte] = Field(description="3 a 5 pontos fortes reais do perfil")
    distribuicao_forcas: list[AreaDeForca] = Field(description="3 a 5 áreas onde está o valor do perfil; percentuais somam 100")
    alertas: list[str] = Field(description="2 a 4 sinais que fazem um recrutador passar direto pelo perfil")
    trajetoria: list[PassagemEmpresa] = Field(description="Uma entrada por empresa, da mais antiga para a mais recente; lista vazia se o perfil não mostra experiências")
    historia: str = Field(description="A história profissional da pessoa contada em 2-4 frases, em segunda pessoa (você), do início até hoje; string vazia se não há experiências")
    insights_mercado: list[str] = Field(description="3 a 6 achados da pesquisa de mercado que importam para essa pessoa, cada um com o que fazer a respeito")
    leitura_trajetoria: str = Field(description="Como um recrutador lê esse histórico (tempo de casa, progressão, trocas), em 1-2 frases; string vazia se não há experiências")
    secoes: list[AvaliacaoSecao]
    skills_a_melhorar: list[SkillAMelhorar] = Field(description="4 a 7 competências com maior distância entre o nível atual e o esperado")
    cargos_compativeis: list[CargoCompativel] = Field(description="3 a 5 cargos para os quais o perfil já é competitivo, do mais aderente ao menos")
    headlines_sugeridas: list[str] = Field(description="3 headlines novas, até 220 caracteres cada")
    sobre_sugerido: str = Field(description="Seção Sobre reescrita, em primeira pessoa, pronta para colar")
    palavras_chave: list[str] = Field(description="8 a 15 palavras-chave que recrutadores buscam para esse perfil")
    ideias_de_posts: list[IdeiaDePost] = Field(description="3 ideias de posts que reforçam o posicionamento da pessoa")
    plano_acao: list[AcaoPlano] = Field(description="5 a 8 ações ordenadas da mais para a menos prioritária")
