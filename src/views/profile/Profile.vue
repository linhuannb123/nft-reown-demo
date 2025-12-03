<template>
  <div class="flex flex-col text-white w-full pt-11">
    <a-row
      align="center"
      justify="center"
      class="md:text-2xl text-center text-lg font-bold">
      <h2>
        {{ 'Wallet Address' }}
      </h2>
    </a-row>

    <a-row class="mt-2 md:text-2xl text-center text-lg font-[500]">
      <a-col :span="24">
        {{ currAddress }}
      </a-col>
    </a-row>
    <a-row
      align="center"
      justify="center"
      class="mt-[4rem] md:text-2xl text-center text-lg font-bold">
      <a-col
        :span="8"
        :xs="8"
        :sm="8"
        :md="6"
        :lg="6"
        :xl="4"
        :xxl="2">
        {{ 'No. of NFTs' }}
      </a-col>
      <a-col
        :span="8"
        :xs="8"
        :sm="8"
        :md="6"
        :lg="6"
        :xl="4"
        :xxl="2">
        {{ 'Total Value' }}
      </a-col>
    </a-row>
    <a-row
      align="center"
      justify="center"
      class="mt-2 text-center md:text-2xl text-lg font-[500]">
      <a-col
        :span="8"
        :xs="8"
        :sm="8"
        :md="6"
        :lg="6"
        :xl="4"
        :xxl="2">
        {{ data.length }}
      </a-col>
      <a-col
        :span="8"
        :xs="8"
        :sm="8"
        :md="6"
        :lg="6"
        :xl="4"
        :xxl="2">
        {{ nftTotalPrice == 0 ? '0.00' + 'ETH' : nftTotalPrice + 'ETH' }}
      </a-col>
    </a-row>
    <a-row
      align="center"
      justify="center"
      class="mt-[2.6rem] text-center md:text-2xl text-lg font-bold">
      <a-col :span="24">
        {{ 'Your NFTs' }}
      </a-col>
    </a-row>
    <a-row
      align="center"
      justify="center"
      wrap
      class="text-center md:text-2xl text-lg font-[500]">
      <template v-if="data.length">
        <template
          v-for="item in data"
          :key="item.tokenId">
          <NftTitle :data="item" />
        </template>
      </template>
      <p
        v-if="data.length == 0"
        class="mt-12">
        {{ 'Oops, No NFT data to display (Are you logged in?)' }}
      </p>
    </a-row>
  </div>
</template>

<script setup lang="ts">
import { BrowserProvider, Contract, Eip1193Provider, formatUnits } from 'ethers'
import NftTitle from '@/components/NftTitle.vue'
import Marketplace from '@/Marketplace.json'
import axios from 'axios'
import { Message } from '@arco-design/web-vue'
import {
  INFTList,
  sumPriceArray,
  WALLET_ERROR,
  CHIAN_ID_ERROR,
  CONNECT_ERROR,
} from '@/market'
import {
  useAppKitAccount,
  useAppKitNetwork,
  useAppKitProvider,
} from '@reown/appkit/vue'
import { useDebounceFn, UseDebounceFnReturn } from '@vueuse/core' // 导入类型

defineOptions({
  name: 'Profile',
})
const accountInfo = useAppKitAccount()
const chainInfo = useAppKitNetwork()
const providerInfo = useAppKitProvider('eip155')
const { success, warning, error } = Message

const currAddress = computed(() => accountInfo.value['address'] || '0x')
const nftTotalPrice = ref<number>(0)
const data = ref<INFTList[]>([])
const getList = async () => {
  nftTotalPrice.value = 0
  data.value = []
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
  let sumPrice = 0
  const numberArr: number[] = []
  try {
    const provider = new BrowserProvider(
      providerInfo.walletProvider as Eip1193Provider,
    )
    const signer = await provider.getSigner()

    const contract = new Contract(
      Marketplace.address,
      Marketplace.abi,
      await signer,
    )
    //
    const transaction = await contract.getMyNFTs()
    // console.log('transaction', transaction)
    const items = await Promise.all(
      transaction.map(async (i: any[]) => {
        const tokenURI = await contract.tokenURI(Number(i[0]))
        const tokenJSON = await axios.get(tokenURI)
        const item = {
          price: Number(formatUnits(i[3], 'ether')),
          tokenId: Number(i[0]),
          seller: i[2],
          owner: i[1],
          image: tokenJSON.data.image,
          name: tokenJSON.data.name,
          description: tokenJSON.data.description,
        }
        numberArr.push(Number(formatUnits(i[3], 'ether')) as number)
        return item
      }),
    )
    sumPrice = sumPriceArray(numberArr)
    data.value = items
    nftTotalPrice.value = sumPrice
    console.log('items', items, sumPrice)
    success('You successfully My List NFT!')
  } catch (e: any) {
    // 详细的错误处理
    if (e.message.includes('Network Error')) {
      error('网络请求失败，请检查网络连接')
    } else if (e.message.includes('execution reverted')) {
      error('合约调用getAllNFTs方法失败，请联系管理员')
    } else {
      error('加载NFT列表失败：' + e.message)
    }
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
    await getList()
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
