import React, { useEffect, useId, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useDebounce } from '../../hooks/useDebounce';
import { apiClient } from '../../services/api';
import { Cliente } from '../../types';

export const LIMITE_SUGESTOES = 20;
const LIMITE_RESULTADOS_MULTIPLOS = 1000;
export const MINIMO_CARACTERES = 2;

interface ClienteAutocompleteProps {
  id?: string;
  valor: string;
  placeholder?: string;
  onValorChange: (texto: string) => void;
  onSelecionar: (cliente: Cliente) => void;
  multiplo?: boolean;
  idsSelecionados?: number[];
  onSelecionarMultiplos?: (clientes: Cliente[]) => void;
  /**
   * Enter sem sugestão destacada pelas setas. Sem esta função, Enter escolhe a primeira sugestão.
   * Enter com sugestão destacada sempre escolhe a destacada.
   */
  onEnter?: () => void;
}

/**
 * Busca de cliente enquanto se digita. O backend procura o termo em qualquer parte do nome,
 * sem diferenciar maiúsculas e acentos: "baru" sugere "Baru", "Baru Cozinha" e "Baru Bar".
 */
export const ClienteAutocomplete: React.FC<ClienteAutocompleteProps> = ({
  id,
  valor,
  placeholder = 'Nome ou CPF/CNPJ do cliente',
  onValorChange,
  onSelecionar,
  multiplo = false,
  idsSelecionados = [],
  onSelecionarMultiplos,
  onEnter,
}) => {
  const [sugestoes, setSugestoes] = useState<Cliente[]>([]);
  const [aberto, setAberto] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [destacado, setDestacado] = useState(-1);
  // Nome recém-escolhido: o campo passa a mostrá-lo e não deve disparar outra busca.
  const nomeEscolhido = useRef<string | null>(null);
  const termo = useDebounce(valor.trim(), 300);
  const idLista = useId();

  useEffect(() => {
    if (nomeEscolhido.current !== null && termo === nomeEscolhido.current) {
      return;
    }
    nomeEscolhido.current = null;
    setDestacado(-1);
    if (termo.length < MINIMO_CARACTERES) {
      setSugestoes([]);
      setAberto(false);
      return;
    }

    let cancelado = false;
    setBuscando(true);
    apiClient
      .listarClientes(0, multiplo ? LIMITE_RESULTADOS_MULTIPLOS : LIMITE_SUGESTOES, termo)
      .then((clientes) => {
        if (cancelado) return;
        setSugestoes(clientes as Cliente[]);
        setAberto(true);
      })
      .catch(() => {
        // Sem sugestões: a busca por texto com Enter continua disponível.
        if (!cancelado) setSugestoes([]);
      })
      .finally(() => {
        if (!cancelado) setBuscando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [multiplo, termo]);

  const selecionar = (cliente: Cliente) => {
    if (multiplo) {
      setAberto(false);
      setSugestoes([]);
      setDestacado(-1);
      onSelecionar(cliente);
      onValorChange('');
      return;
    }
    nomeEscolhido.current = cliente.nome.trim();
    setAberto(false);
    setSugestoes([]);
    setDestacado(-1);
    onSelecionar(cliente);
  };

  const selecionarTodos = () => {
    onSelecionarMultiplos?.(sugestoesAtuais.filter((cliente) => !idsSelecionados.includes(cliente.id)));
    setAberto(false);
    setSugestoes([]);
    setDestacado(-1);
    onValorChange('');
  };

  const listaVisivel = aberto && termo.length >= MINIMO_CARACTERES && !buscando;
  // O texto mudou e a busca ainda não respondeu: as sugestões na tela são do termo anterior.
  const sugestoesAtuais = valor.trim() === termo ? sugestoes : [];

  const aoTeclar = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && sugestoesAtuais.length > 0) {
      e.preventDefault();
      setAberto(true);
      setDestacado((atual) => (atual + 1) % sugestoesAtuais.length);
    } else if (e.key === 'ArrowUp' && sugestoesAtuais.length > 0) {
      e.preventDefault();
      setDestacado((atual) => (atual <= 0 ? sugestoesAtuais.length - 1 : atual - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (destacado >= 0 && sugestoesAtuais[destacado]) {
        selecionar(sugestoesAtuais[destacado]);
      } else if (onEnter) {
        setAberto(false);
        onEnter();
      } else if (sugestoesAtuais.length > 0) {
        selecionar(sugestoesAtuais[0]);
      }
    } else if (e.key === 'Escape') {
      setAberto(false);
      setDestacado(-1);
    }
  };

  return (
    <div className="relative">
      <Input
        id={id}
        value={valor}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={listaVisivel}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={destacado >= 0 ? `${idLista}-${destacado}` : undefined}
        onChange={(e) => onValorChange(e.target.value)}
        onFocus={() => setAberto(sugestoes.length > 0)}
        onBlur={() => setAberto(false)}
        onKeyDown={aoTeclar}
      />
      {buscando && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
          Buscando...
        </span>
      )}
      {listaVisivel && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
          {multiplo && termo && sugestoesAtuais.length > 0 && (
            <button
              type="button"
              className="w-full border-b border-slate-200 px-3 py-2 text-left text-sm font-medium text-sky-700 hover:bg-sky-50"
              onMouseDown={(e) => e.preventDefault()}
              onClick={selecionarTodos}
            >
              Selecionar todos ({sugestoesAtuais.length})
            </button>
          )}
          <ul id={idLista} role="listbox" className="max-h-64 overflow-auto">
            {sugestoesAtuais.length === 0 ? (
              <li className="px-3 py-2 text-sm text-slate-500">Nenhum cliente encontrado com "{termo}".</li>
            ) : (
              sugestoesAtuais.map((cliente, indice) => {
                const selecionado = idsSelecionados.includes(cliente.id);
                return (
                  <li
                    key={cliente.id}
                    id={`${idLista}-${indice}`}
                    role="option"
                    aria-selected={selecionado || indice === destacado}
                    className={`flex cursor-pointer items-center justify-between px-3 py-2 text-sm ${indice === destacado ? 'bg-sky-100' : 'hover:bg-sky-50'}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      if (!selecionado) selecionar(cliente);
                    }}
                    onMouseEnter={() => setDestacado(indice)}
                  >
                    <span>
                      <span className="font-medium text-slate-800">{cliente.nome}</span>
                      {cliente.documento && <span className="ml-2 text-xs text-slate-500">{cliente.documento}</span>}
                    </span>
                    {selecionado && <Check aria-label="Selecionado" className="h-4 w-4 text-sky-600" />}
                  </li>
                );
              })
            )}
            {sugestoesAtuais.length === (multiplo ? LIMITE_RESULTADOS_MULTIPLOS : LIMITE_SUGESTOES) && (
              <li className="border-t px-3 py-2 text-xs text-slate-500">
                Mostrando os {multiplo ? LIMITE_RESULTADOS_MULTIPLOS : LIMITE_SUGESTOES} primeiros. Digite mais para refinar.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
