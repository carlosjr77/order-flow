import {
  CriarUsuarioData,
  AtualizarUsuarioData,
  TrocaSenhaData,
  ClienteResolvido,
  ExtratoCliente,
  FiltrosTitulos,
  FiltrosVendas,
  NovoRecebimento,
  PaginaTitulos,
  PaginaVendasSemCliente,
  RecebimentoFinanceiro,
  RelatorioCliente,
  TipoDataFiltro,
  ConsolidadoProdutos,
  FiltrosConsolidado,
  HistoricoCusto,
  OrigemCusto,
  ProdutosAgrupados,
  ResumoDevedores,
} from '../types';

// API Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export class APIClient {
  private baseURL: string;
  private token: string | null;

  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = localStorage.getItem('access_token');
  }

  setToken(token: string) {
    this.token = token;
    localStorage.setItem('access_token', token);
  }

  getToken(): string | null {
    return this.token;
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('access_token');
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    return headers;
  }

  async request<T>(
    endpoint: string,
    method: string = 'GET',
    body?: any
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;

    const options: RequestInit = {
      method,
      headers: this.getHeaders(),
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      if (response.status === 401) {
        this.clearToken();
        window.location.href = '/login';
      }
      const errorText = await response.text().catch(() => response.statusText);
      throw new Error(`API Error ${response.status}: ${errorText}`);
    }

    // Retornar null para 204 No Content
    if (response.status === 204) {
      return null as T;
    }

    return response.json();
  }

  // Auth endpoints
  async login(username: string, password: string) {
    return this.request('/api/auth/login', 'POST', { username, password });
  }

  async register(username: string, email: string, password: string) {
    return this.request('/api/auth/register', 'POST', { username, email, password });
  }

  async getMe() {
    return this.request('/api/auth/me', 'GET');
  }

  async trocarSenha(senhaAtual: string, novaSenha: string) {
    return this.request('/api/auth/trocar-senha', 'POST', {
      senha_atual: senhaAtual,
      nova_senha: novaSenha,
    });
  }

  async logout() {
    return this.request('/api/auth/logout', 'POST');
  }

  // Produtos endpoints
  async listarProdutos(skip = 0, limit = 100, busca?: string) {
    const params = new URLSearchParams();
    params.append('skip', skip.toString());
    params.append('limit', limit.toString());
    if (busca) params.append('busca', busca);
    return this.request(`/api/produtos?${params}`, 'GET');
  }

  async listarProdutosAgrupados(termo: string): Promise<ProdutosAgrupados> {
    return this.request(`/api/produtos/agrupado?${new URLSearchParams({ termo })}`, 'GET');
  }

  async atualizarCustoProduto(id: number, precoCusto: number, origem: OrigemCusto, observacao?: string) {
    return this.request(`/api/produtos/${id}/custo`, 'PATCH', {
      preco_custo: precoCusto,
      origem,
      observacao: observacao || null,
    });
  }

  async atualizarCustosEmLote(
    itens: { produto_id: number; preco_custo: number }[],
    origem: OrigemCusto,
    observacao?: string
  ): Promise<{ alterados: number; sem_alteracao: number; historico: HistoricoCusto[] }> {
    return this.request('/api/produtos/custos/lote', 'POST', { itens, origem, observacao: observacao || null });
  }

  async listarHistoricoCusto(id: number, limite = 20): Promise<HistoricoCusto[]> {
    return this.request(`/api/produtos/${id}/custo/historico?limite=${limite}`, 'GET');
  }

  async consolidadoProdutos(filtros: FiltrosConsolidado): Promise<ConsolidadoProdutos> {
    const params = new URLSearchParams({ data_inicio: filtros.data_inicio, data_fim: filtros.data_fim });
    if (filtros.termo?.trim()) params.append('termo', filtros.termo.trim());
    if (filtros.cliente_id) params.append('cliente_id', String(filtros.cliente_id));
    if (filtros.tabela_preco_id) params.append('tabela_preco_id', String(filtros.tabela_preco_id));
    if (filtros.incluir_canceladas) params.append('incluir_canceladas', 'true');
    return this.request(`/api/vendas/consolidado-produtos?${params}`, 'GET');
  }

  async resumoDevedores(limite = 5): Promise<ResumoDevedores> {
    return this.request(`/api/financeiro/devedores?limite=${limite}`, 'GET');
  }

  async obterProduto(id: number) {
    return this.request(`/api/produtos/${id}`, 'GET');
  }

  async criarProduto(data: any) {
    return this.request('/api/produtos', 'POST', data);
  }

  async atualizarProduto(id: number, data: any) {
    return this.request(`/api/produtos/${id}`, 'PUT', data);
  }

  async deletarProduto(id: number) {
    return this.request(`/api/produtos/${id}`, 'DELETE');
  }

  async adicionarEstoque(id: number, quantidade: number) {
    return this.request(`/api/produtos/${id}/estoque/adicionar?quantidade=${quantidade}`, 'PUT');
  }

  async removerEstoque(id: number, quantidade: number) {
    return this.request(`/api/produtos/${id}/estoque/remover?quantidade=${quantidade}`, 'PUT');
  }

  // Vendas endpoints
  async listarVendas(
    skip = 0,
    limit = 100,
    status?: string,
    includeDeleted: boolean = false,
    includeItemCosts: boolean = false,
    filtros: FiltrosVendas = {}
  ) {
    const params = new URLSearchParams();
    params.append('skip', skip.toString());
    params.append('limit', limit.toString());
    if (status) params.append('status_filter', status);
    if (includeDeleted) params.append('include_deleted', 'true');
    if (includeItemCosts) params.append('include_item_costs', 'true');
    Object.entries(filtros).forEach(([chave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') params.append(chave, String(valor));
    });
    return this.request(`/api/vendas?${params}`, 'GET');
  }

  async obterVenda(id: number) {
    return this.request(`/api/vendas/${id}`, 'GET');
  }

  async criarVenda(data: any) {
    return this.request('/api/vendas', 'POST', data);
  }

  async emitirNFe(vendaId: number) {
    return this.request('/api/fiscal/nfe/emitir', 'POST', { venda_id: vendaId });
  }

  async obterDanfeNFe(vendaId: number): Promise<{ blob: Blob; filename: string }> {
    const response = await fetch(`${this.baseURL}/api/fiscal/nfe/${vendaId}/danfe`, { headers: this.getHeaders() });
    if (!response.ok) throw new Error(`API Error ${response.status}`);
    const disposition = response.headers.get('Content-Disposition') || '';
    return { blob: await response.blob(), filename: disposition.match(/filename="?([^";]+)"?/i)?.[1] || 'DANFE.pdf' };
  }

  async concluirVenda(id: number) {
    return this.request(`/api/vendas/${id}/concluir`, 'PUT');
  }

  async cancelarVenda(id: number, motivoCancelamento?: string) {
    return this.request(`/api/vendas/${id}/cancelar`, 'PUT', {
      motivo_cancelamento: motivoCancelamento || null,
    });
  }

  async excluirVenda(id: number, motivoCancelamento?: string) {
    return this.request(`/api/vendas/${id}`, 'DELETE', {
      motivo_cancelamento: motivoCancelamento || null,
    });
  }

  async editarVenda(id: number, data: any) {
    return this.request(`/api/vendas/${id}`, 'PUT', data);
  }

  // Financeiro endpoints
  async buscarTitulos(filtros: FiltrosTitulos): Promise<PaginaTitulos> {
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([chave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') params.append(chave, String(valor));
    });
    return this.request(`/api/financeiro/titulos?${params}`, 'GET');
  }

  async registrarRecebimento(dados: NovoRecebimento): Promise<RecebimentoFinanceiro> {
    return this.request('/api/financeiro/recebimentos', 'POST', dados);
  }

  async alocarRecebimento(
    recebimentoId: number,
    alocacoes: NovoRecebimento['alocacoes']
  ): Promise<RecebimentoFinanceiro> {
    return this.request(`/api/financeiro/recebimentos/${recebimentoId}/alocacoes`, 'POST', { alocacoes });
  }

  async estornarRecebimento(recebimentoId: number, motivo: string): Promise<RecebimentoFinanceiro> {
    return this.request(`/api/financeiro/recebimentos/${recebimentoId}/estornar`, 'POST', { motivo });
  }

  async resolverCliente(nome: string): Promise<ClienteResolvido> {
    return this.request('/api/financeiro/clientes/resolver', 'POST', { nome });
  }

  async obterRelatorioCliente(
    clienteId: number,
    periodo: { data_inicio: string; data_fim: string; tipo_data: TipoDataFiltro }
  ): Promise<RelatorioCliente> {
    const params = new URLSearchParams(periodo);
    return this.request(`/api/financeiro/clientes/${clienteId}/relatorio?${params}`, 'GET');
  }

  async obterRelatorioClientes(
    clienteIds: number[],
    periodo: { data_inicio: string; data_fim: string; tipo_data: TipoDataFiltro }
  ): Promise<RelatorioCliente> {
    const params = new URLSearchParams(periodo);
    clienteIds.forEach((id) => params.append('cliente_ids', String(id)));
    return this.request(`/api/financeiro/clientes/relatorio?${params}`, 'GET');
  }

  async obterExtratoCliente(clienteId: number): Promise<ExtratoCliente> {
    return this.request(`/api/financeiro/clientes/${clienteId}/extrato`, 'GET');
  }

  async listarVendasSemCliente(pagina = 1, limite = 50): Promise<PaginaVendasSemCliente> {
    return this.request(`/api/financeiro/vendas-sem-cliente?pagina=${pagina}&limite=${limite}`, 'GET');
  }

  async vincularVendaCliente(vendaId: number, clienteId: number) {
    return this.request(`/api/financeiro/vendas/${vendaId}/cliente`, 'PUT', { cliente_id: clienteId });
  }

  // Empresas endpoints
  async listarEmpresas(skip = 0, limit = 100) {
    const params = new URLSearchParams();
    params.append('skip', skip.toString());
    params.append('limit', limit.toString());
    return this.request(`/api/empresas?${params}`, 'GET');
  }

  async obterDadosEmpresa() {
    return this.request('/api/empresas/dados', 'GET');
  }

  async obterEmpresa(id: number) {
    return this.request(`/api/empresas/${id}`, 'GET');
  }

  async criarEmpresa(data: any) {
    return this.request('/api/empresas', 'POST', data);
  }

  async atualizarEmpresa(id: number, data: any) {
    return this.request(`/api/empresas/${id}`, 'PUT', data);
  }

  async deletarEmpresa(id: number) {
    return this.request(`/api/empresas/${id}`, 'DELETE');
  }

  // Clientes endpoints
  async listarClientes(skip = 0, limit = 100, busca?: string) {
    const params = new URLSearchParams();
    params.append('skip', skip.toString());
    params.append('limit', limit.toString());
    if (busca) params.append('busca', busca);
    return this.request(`/api/clientes?${params}`, 'GET');
  }

  async obterCliente(id: number) {
    return this.request(`/api/clientes/${id}`, 'GET');
  }

  async criarCliente(data: any) {
    return this.request('/api/clientes', 'POST', data);
  }

  async atualizarCliente(id: number, data: any) {
    return this.request(`/api/clientes/${id}`, 'PUT', data);
  }

  async deletarCliente(id: number) {
    return this.request(`/api/clientes/${id}`, 'DELETE');
  }

  // Usuários endpoints (apenas admin)
  async listarUsuarios(skip = 0, limit = 100) {
    const params = new URLSearchParams();
    params.append('skip', skip.toString());
    params.append('limit', limit.toString());
    return this.request(`/api/usuarios?${params}`, 'GET');
  }

  async obterUsuario(id: number) {
    return this.request(`/api/usuarios/${id}`, 'GET');
  }

  async criarUsuario(data: CriarUsuarioData) {
    return this.request('/api/usuarios', 'POST', data);
  }

  async atualizarUsuario(id: number, data: AtualizarUsuarioData) {
    return this.request(`/api/usuarios/${id}`, 'PUT', data);
  }

  async deletarUsuario(id: number) {
    return this.request(`/api/usuarios/${id}`, 'DELETE');
  }

  async resetarSenhaUsuario(id: number, novaSenha: string) {
    return this.request(`/api/usuarios/${id}/resetar-senha`, 'POST', { nova_senha: novaSenha });
  }

  async reativarUsuario(id: number) {
    return this.request(`/api/usuarios/${id}/reativar`, 'POST');
  }

  async listarPerfis() {
    return this.request('/api/usuarios/perfil/opcoes', 'GET');
  }

  // Auditoria endpoints (apenas admin)
  async listarLogs(params?: {
    skip?: number;
    limit?: number;
    acao?: string;
    entidade?: string;
    user_id?: number;
    data_inicio?: string;
    data_fim?: string;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.skip !== undefined) queryParams.append('skip', params.skip.toString());
    if (params?.limit !== undefined) queryParams.append('limit', params.limit.toString());
    if (params?.acao) queryParams.append('acao', params.acao);
    if (params?.entidade) queryParams.append('entidade', params.entidade);
    if (params?.user_id !== undefined) queryParams.append('user_id', params.user_id.toString());
    if (params?.data_inicio) queryParams.append('data_inicio', params.data_inicio);
    if (params?.data_fim) queryParams.append('data_fim', params.data_fim);
    return this.request(`/api/audit?${queryParams}`, 'GET');
  }

  async listarAcoesAuditoria() {
    return this.request('/api/audit/acoes', 'GET');
  }

  async listarEntidadesAuditoria() {
    return this.request('/api/audit/entidades', 'GET');
  }

  async estatisticasAuditoria() {
    return this.request('/api/audit/estatisticas', 'GET');
  }

  // Tabelas de Preço endpoints
  async listarTabelasPreco(skip = 0, limit = 100, apenasAtivas = false, busca?: string) {
    const params = new URLSearchParams();
    params.append('skip', skip.toString());
    params.append('limit', limit.toString());
    if (apenasAtivas) params.append('apenas_ativas', 'true');
    if (busca) params.append('busca', busca);
    return this.request(`/api/tabelas-preco?${params}`, 'GET');
  }

  async obterTabelaPreco(id: number) {
    return this.request(`/api/tabelas-preco/${id}`, 'GET');
  }

  async criarTabelaPreco(data: any) {
    return this.request('/api/tabelas-preco', 'POST', data);
  }

  async atualizarTabelaPreco(id: number, data: any) {
    return this.request(`/api/tabelas-preco/${id}`, 'PUT', data);
  }

  async deletarTabelaPreco(id: number) {
    return this.request(`/api/tabelas-preco/${id}`, 'DELETE');
  }

  async sugerirTabelaPreco(formData: FormData) {
    const url = `${this.baseURL}/api/tabelas-preco/sugestao`;
    const headers: HeadersInit = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      if (response.status === 401) {
        this.clearToken();
        window.location.href = '/login';
      }
      const errorText = await response.text().catch(() => response.statusText);
      throw new Error(errorText || `API Error ${response.status}`);
    }

    return response.json();
  }
}

export const apiClient = new APIClient();
