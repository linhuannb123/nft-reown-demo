<template>
  <div
    class="h-1/2 w-full text-white text-lg flex flex-col justify-center items-center pt-20">
    <div
      class="flex flex-row justify-center items-center pt-2 text-lg font-bold">
      Top NFTs
    </div>

    <a-spin
      :loading="loading"
      tip="loading..."
      v-if="loading" />

    <div class="w-full flex justify-center flex-wrap warpple-class">
      <template
        v-for="value in data"
        :key="value.tokenId">
        <NftTitle
          :data="value"
          class="pb-2" />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import Marketplace from '@/Marketplace.json'
import { BrowserProvider, Contract, formatUnits, Eip1193Provider } from 'ethers'
import axios from 'axios'
import { INFTList, WALLET_ERROR, CHIAN_ID_ERROR, CONNECT_ERROR } from '@/market'
import { Message } from '@arco-design/web-vue'
import {
  useAppKitAccount,
  useAppKitNetwork,
  useAppKitProvider,
} from '@reown/appkit/vue'
import { useDebounceFn, UseDebounceFnReturn } from '@vueuse/core' // 导入类型

defineOptions({
  name: 'Marketplace',
})

// 状态定义
const data = ref<INFTList[]>([])
const loading = ref<boolean>(false)
const accountInfo = useAppKitAccount()
const chainInfo = useAppKitNetwork()
const providerInfo = useAppKitProvider('eip155')
const { success, warning, error } = Message

// 获取NFT列表核心函数
const getAllNFTs = async () => {
  data.value = []
  if (loading.value) return

  if (!providerInfo.walletProvider) {
    warning(WALLET_ERROR)
    return
  }
  const walletAddress = accountInfo.value.address
  const walletChainId = chainInfo.value.chainId
  if (!walletAddress || !walletChainId) {
    warning(CONNECT_ERROR)
    return
  }
  if (walletChainId !== 31337) {
    warning(CHIAN_ID_ERROR)
    return
  }

  try {
    loading.value = true
    const provider = new BrowserProvider(
      providerInfo.walletProvider as Eip1193Provider,
    )
    const signer = await provider.getSigner()
    const contract = new Contract(Marketplace.address, Marketplace.abi, signer)

    const transaction = await contract.getAllNFTs()
    const items = await Promise.all(
      transaction.map(async (i: any[]) => {
        const tokenURI = await contract.tokenURI(i[0])
        const pinataJson = await axios.get(tokenURI)
        return {
          price: formatUnits(i[3], 'ether'),
          tokenId: Number(i[0]),
          seller: i[2],
          owner: i[1],
          image: pinataJson.data.image,
          name: pinataJson.data.name,
          description: pinataJson.data.description,
        }
      }),
    )

    data.value = items
    success(`成功加载 ${items.length} 个 NFT 数据`)
  } catch (e: any) {
    if (e.message.includes('Network Error')) {
      error('网络请求失败，请检查网络连接')
    } else if (e.message.includes('execution reverted')) {
      error('合约调用失败，请联系管理员')
    } else {
      error(`加载 NFT 数据失败：${e.message}`)
    }
  } finally {
    loading.value = false
  }
}

// 关键1：显式声明防抖函数的类型
const debouncedHandle: UseDebounceFnReturn<() => Promise<void>> = useDebounceFn(
  async () => {
    const walletAddress = accountInfo.value.address
    const walletChainId = chainInfo.value.chainId

    if (walletAddress && walletChainId && walletChainId !== 31337) {
      data.value = []
      warning(CHIAN_ID_ERROR)
      return
    }
    if (!walletAddress || !walletChainId) {
      data.value = []
      warning(WALLET_ERROR)
      return
    }
    await getAllNFTs()
  },
  150,
)

// 关键2：提取防抖的执行方法（不是整个对象）
const handleStableChange = debouncedHandle

// 监听变化（调用防抖后的执行方法）
watch(
  [() => accountInfo.value, () => chainInfo.value],
  () => handleStableChange(), // 调用 execute 方法
  { deep: true, immediate: true },
)
</script>

<style scoped lang="scss">
:deep(.arco-link) {
  &:hover {
    background-color: transparent;
  }
}
:deep(.warpple-class) {
  a {
    div {
      padding-bottom: 0.5rem;
    }
  }
}
</style>
