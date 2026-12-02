async function criar(){
    // Coleta os dados e envia o cadastro do novo produto.
    const id = document.getElementById('id').value
    const nome = document.getElementById('nome').value
    const tipo_movimentacao = document.getElementById('tipo_movimentacao').value.trim().toUpperCase()
    const quantidade = document.getElementById('quantidade').value
    const responsavel = document.getElementById('responsavel').value

    const response = await fetch(
        'http://localhost:3000/api/v1/produto', { 
            method:"POST", 
            headers:{
                "Content-type": "application/json"
            }, 
            body: JSON.stringify({id, nome, tipo_movimentacao, quantidade, responsavel})
        })

    const data = await response.json()

    console.log(data)
    const resultado = document.getElementById('resultado')
    resultado.innerText = data.message

}

async function buscarTodos(){
    // Busca os produtos e monta os cartões com o saldo atualizado.
    const response = await fetch('http://localhost:3000/api/v1/produtos')
    const data = await response.json()

    console.log(data)
    const lista = document.getElementById('listaProdutos')
    lista.innerHTML=""

    if (!data.produtos.length) {
        const vazio = document.createElement("li")
        vazio.className = "lista-vazia"
        vazio.innerText = "Nenhum produto cadastrado."
        lista.appendChild(vazio)
        return
    }

    data.produtos.forEach((produto, indice) =>{
        const li = document.createElement("li")
        li.className = "produto-card"
        li.style.animationDelay = `${indice * 80}ms`

        const entrada = produto.tipo_movimentacao === 'E'
        const tipo = document.createElement("span")
        tipo.className = entrada ? "tipo tipo-entrada" : "tipo tipo-saida"
        tipo.innerText = entrada ? "E · Entrada" : "S · Saída"

        const titulo = document.createElement("h3")
        titulo.innerText = produto.nome

        const detalhes = document.createElement("div")
        detalhes.className = "produto-detalhes"

        const adicionarDetalhe = (rotulo, valor) => {
            const detalhe = document.createElement("p")
            const textoRotulo = document.createElement("strong")
            textoRotulo.innerText = rotulo
            detalhe.append(textoRotulo, ` ${valor}`)
            detalhes.appendChild(detalhe)
        }

        const movimentacoes = produto.movimentacoes || []
        const totalEntradas = movimentacoes
            .filter(movimentacao => movimentacao.tipo_movimentacao === 'E')
            .reduce((total, movimentacao) => total + movimentacao.quantidade, 0)
        const totalSaidas = movimentacoes
            .filter(movimentacao => movimentacao.tipo_movimentacao === 'S')
            .reduce((total, movimentacao) => total + movimentacao.quantidade, 0)

        adicionarDetalhe("ID:", produto.id)
        adicionarDetalhe("Entradas:", totalEntradas)
        adicionarDetalhe("Saídas:", totalSaidas)
        adicionarDetalhe("Responsável:", produto.responsavel)
        adicionarDetalhe("Saldo atual:", produto.saldo ?? 0)

        li.append(tipo, titulo, detalhes)
        lista.appendChild(li)
    })
}

async function alterar(){
    // Registra uma entrada ou saída no estoque do produto informado.
    const id = document.getElementById('id').value
    const nome = document.getElementById('nome').value
    const tipo_movimentacao = document.getElementById('tipo_movimentacao').value.trim().toUpperCase()
    const quantidade = document.getElementById('quantidade').value
    const responsavel = document.getElementById('responsavel').value

    const response = await fetch(
        `http://localhost:3000/api/v1/produto/${id}`, { 
            method:"PUT", 
            headers:{
                "Content-type": "application/json"
            }, 
            body: JSON.stringify({nome, tipo_movimentacao, quantidade, responsavel})
        })

    const data = await response.json()

    console.log(data)
    const resultado = document.getElementById('resultado')
    resultado.innerText = data.message
}

async function deletar(){
    // Remove o produto correspondente ao ID informado.
    const id = document.getElementById('id').value

    const response = await fetch(
        `http://localhost:3000/api/v1/produto/${id}`, { 
            method:"DELETE", 
            headers:{
                "Content-type": "application/json"
            },
        })

    const data = await response.json()

    console.log(data)
    const resultado = document.getElementById('resultado')
    resultado.innerText = data.message

}